import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { nextVisit, type Visit, type VisitEvent } from './visit.ts'

const enter: VisitEvent = { type: 'enter', bubbleId: 'a', had: false, tracked: true }
const back: VisitEvent[] = [
  { type: 'start' },
  { type: 'overlay', open: true },
  { type: 'overlay', open: false },
]
const run = (...events: VisitEvent[]) =>
  events.reduce<Visit | null>((visit, event) => nextVisit(visit, event), null)
const complete: VisitEvent = { type: 'complete', seen: false }

describe('a visit to a stop', () => {
  it('gives the badge only once the host says it is complete', () => {
    assert.equal(run(enter)?.kind, 'entry')
    assert.equal(run(enter, ...back)?.kind, 'saving')
    assert.equal(run(enter, ...back, complete)?.kind, 'win')
    // Never while the activity is still open.
    assert.equal(run(enter, back[0], back[1], complete)?.kind, 'inside')
  })

  it('says it is waiting when it is not complete, and still gives it if the word comes late', () => {
    const half = run(enter, ...back, { type: 'incomplete' })
    assert.equal(half?.kind, 'half')
    assert.equal(nextVisit(half, complete)?.kind, 'win')
    assert.equal(nextVisit(half, { type: 'start' })?.kind, 'going')
  })

  it('goes back to the map without a prize when the host does not answer', () => {
    assert.equal(run(enter, ...back, { type: 'gave-up' }), null)
    assert.equal(run(enter, { type: 'start' }, { type: 'gave-up' }), null)
  })

  it('never gives the same badge twice', () => {
    assert.equal(run({ ...enter, had: true }, ...back, complete)?.kind, 'again')
    assert.equal(run(enter, ...back, { type: 'complete', seen: true })?.kind, 'again')
  })

  it('has nothing to say about an activity Moodle does not track', () => {
    assert.equal(run({ ...enter, tracked: false }, ...back), null)
  })

  it('celebrates a badge left from another time, but not over a visit', () => {
    const pending: VisitEvent = { type: 'pending', bubbleId: 'b' }
    assert.deepEqual(run(pending), { kind: 'win', bubbleId: 'b', had: false, tracked: true })
    assert.equal(run(enter, pending)?.bubbleId, 'a')
  })
})
