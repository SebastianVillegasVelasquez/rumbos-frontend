import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { stampFor } from './stamp.ts'

const status = (final: string) => ({ outcome: { final: { status: final } } }) as never

describe('stampFor', () => {
  it('stamps a pass only when the backend says so', () => {
    assert.equal(stampFor(status('passed')), 'passed')
    assert.equal(stampFor(status('not_required_passed_checkin')), 'passed')
    assert.equal(stampFor(status('exhausted')), 'visited')
    assert.equal(stampFor(undefined), 'visited')
  })
})
