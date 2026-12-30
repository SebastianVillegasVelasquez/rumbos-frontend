import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validated } from '../../../contracts/openapiExample.ts'
import { parseClosingStatus } from '../infrastructure/parseClosingStatus.ts'
import { type ClosingStatus } from './closingStatus.ts'
import {
  ACTIVITY_RETRY_DELAYS_MS,
  MIN_HIDDEN_MS,
  VISIBILITY_DEBOUNCE_MS,
  createEligibilityChecks,
} from './eligibilityChecks.ts'

const statusOf = (state: string, remaining: number): ClosingStatus =>
  parseClosingStatus(
    validated('GET', '/trainer/closing', 200, {
      enforced: false,
      preview: false,
      available: true,
      reason: null,
      progress: null,
      final: null,
      outcome: null,
      eligibility: { state, remaining_count: remaining, evaluated_at: '2026-12-06T10:00:00Z' },
    })
  )

// A clock and a scheduler the test moves by hand, and reads that answer when it says so.
const rig = (before: number | null = 1) => {
  let now = 0
  const timers: { at: number; run: () => void; live: boolean }[] = []
  const reads: { fresh: boolean; answer: (status: ClosingStatus) => void; fail: () => void }[] = []
  const applied: ClosingStatus[] = []
  const errors: unknown[] = []
  const checks = createEligibilityChecks({
    fetchStatus: (fresh) =>
      new Promise((resolve, reject) =>
        reads.push({ fresh, answer: resolve, fail: () => reject(new Error('down')) })
      ),
    apply: (status) => applied.push(status),
    remaining: () => before,
    now: () => now,
    schedule: (run, delayMs) => {
      const timer = { at: now + delayMs, run, live: true }
      timers.push(timer)
      return () => void (timer.live = false)
    },
    onError: (error) => errors.push(error),
  })
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  const advance = async (ms: number) => {
    // Answers already given settle first, so the timers they schedule are seen.
    await flush()
    const target = now + ms
    for (;;) {
      const due = timers
        .filter((timer) => timer.live && timer.at <= target)
        .sort((a, b) => a.at - b.at)[0]
      if (!due) break
      now = Math.max(now, due.at)
      due.live = false
      due.run()
      await flush()
    }
    now = target
    await flush()
  }
  return { checks, reads, applied, errors, advance, flush }
}

describe('activity closed: a fresh read, then a bounded retry', () => {
  it('reads fresh at once and stops when the completion is there', async () => {
    const r = rig()
    r.checks.activityClosed()
    await r.advance(0)
    assert.equal(r.reads.length, 1)
    assert.equal(r.reads[0].fresh, true)
    r.reads[0].answer(statusOf('eligible', 0))
    await r.advance(60_000)
    assert.equal(r.reads.length, 1, 'an eligible answer ends the window')
    assert.equal(r.applied.length, 1)
  })

  it('keeps asking while Moodle lags, at the documented delays, then stops', async () => {
    const r = rig()
    r.checks.activityClosed()
    const times: number[] = []
    let t = 0
    for (const delay of ACTIVITY_RETRY_DELAYS_MS) {
      await r.advance(delay)
      t += delay
      assert.equal(r.reads.length, times.length + 1, `read at ${t} ms`)
      times.push(t)
      r.reads[r.reads.length - 1].answer(statusOf('content_incomplete', 1))
      await r.flush()
    }
    await r.advance(120_000)
    assert.equal(r.reads.length, ACTIVITY_RETRY_DELAYS_MS.length, 'never a loop')
    assert.deepEqual(times, [0, 2_000, 6_000, 14_000])
    assert.ok(r.reads.every((read) => read.fresh))
  })

  it('stops when the count went down even though content is still left', async () => {
    const r = rig(3)
    r.checks.activityClosed()
    await r.advance(0)
    r.reads[0].answer(statusOf('content_incomplete', 2))
    await r.advance(60_000)
    assert.equal(r.reads.length, 1)
  })

  it('retries after a failed read, and shows nothing for it', async () => {
    const r = rig()
    r.checks.activityClosed()
    await r.advance(0)
    r.reads[0].fail()
    await r.advance(2_000)
    assert.equal(r.reads.length, 2)
    assert.equal(r.errors.length, 1)
    assert.equal(r.applied.length, 0)
  })

  it('a second close restarts the window instead of stacking another', async () => {
    const r = rig()
    r.checks.activityClosed()
    await r.advance(0)
    r.checks.activityClosed()
    await r.advance(0)
    r.reads[0].answer(statusOf('content_incomplete', 1))
    await r.advance(0)
    r.reads[1].answer(statusOf('content_incomplete', 1))
    await r.advance(2_000)
    assert.equal(r.reads.length, 3, 'one chain, not two')
  })
})

describe('stale answers and unmount', () => {
  it('drops a slow answer that arrives after a newer one', async () => {
    const r = rig()
    r.checks.activityClosed()
    await r.advance(0)
    // The first read is slow; the retry's answer comes back first.
    r.checks.activityClosed()
    await r.advance(0)
    r.reads[1].answer(statusOf('eligible', 0))
    await r.flush()
    r.reads[0].answer(statusOf('content_incomplete', 1))
    await r.flush()
    assert.deepEqual(
      r.applied.map((status) => status.eligibility?.state),
      ['eligible']
    )
  })

  it('a plain read answered late does not put an older state over a fresh one', async () => {
    const r = rig()
    r.checks.hostStateReceived()
    await r.advance(0)
    r.checks.activityClosed()
    await r.advance(0)
    r.reads[1].answer(statusOf('eligible', 0))
    await r.flush()
    r.reads[0].answer(statusOf('content_incomplete', 1))
    await r.flush()
    assert.deepEqual(
      r.applied.map((status) => status.eligibility?.state),
      ['eligible']
    )
  })

  it('applies nothing and fires nothing after dispose', async () => {
    const r = rig()
    r.checks.activityClosed()
    await r.advance(0)
    r.checks.dispose()
    r.reads[0].answer(statusOf('eligible', 0))
    await r.advance(60_000)
    assert.equal(r.applied.length, 0)
    r.checks.activityClosed()
    r.checks.visibilityChanged(true)
    await r.advance(60_000)
    assert.equal(r.reads.length, 1)
  })

  it('dispose cancels a retry that was waiting', async () => {
    const r = rig()
    r.checks.activityClosed()
    await r.advance(0)
    r.reads[0].answer(statusOf('content_incomplete', 1))
    await r.flush()
    r.checks.dispose()
    await r.advance(60_000)
    assert.equal(r.reads.length, 1)
  })
})

describe('the tab becomes visible again', () => {
  it('reads once, not fresh, after a while away and the debounce', async () => {
    const r = rig()
    r.checks.visibilityChanged(false)
    await r.advance(MIN_HIDDEN_MS)
    r.checks.visibilityChanged(true)
    await r.advance(VISIBILITY_DEBOUNCE_MS - 1)
    assert.equal(r.reads.length, 0, 'debounced')
    await r.advance(1)
    assert.equal(r.reads.length, 1)
    assert.equal(r.reads[0].fresh, false)
  })

  it('a glance away reads nothing', async () => {
    const r = rig()
    r.checks.visibilityChanged(false)
    await r.advance(MIN_HIDDEN_MS - 1)
    r.checks.visibilityChanged(true)
    await r.advance(10_000)
    assert.equal(r.reads.length, 0)
  })

  it('a burst of events costs one read', async () => {
    const r = rig()
    r.checks.visibilityChanged(false)
    await r.advance(MIN_HIDDEN_MS)
    r.checks.visibilityChanged(true)
    r.checks.visibilityChanged(true)
    r.checks.visibilityChanged(true)
    await r.advance(10_000)
    assert.equal(r.reads.length, 1)
  })
})
