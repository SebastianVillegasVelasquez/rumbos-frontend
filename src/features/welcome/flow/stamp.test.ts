import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { stampFor, stampPictureId } from './stamp.ts'

const status = (final: string) => ({ outcome: { final: { status: final } } }) as never

describe('stampFor', () => {
  it('stamps a pass only when the backend says so', () => {
    assert.equal(stampFor(status('passed')), 'passed')
    assert.equal(stampFor(status('not_required_passed_checkin')), 'passed')
    assert.equal(stampFor(status('exhausted')), 'visited')
    assert.equal(stampFor(undefined), 'visited')
  })
})

describe('stampPictureId', () => {
  const step = { passedAssetId: 'won', visitedAssetId: 'seen' }

  it('gives each outcome its own picture', () => {
    assert.equal(stampPictureId(step, 'passed'), 'won')
    assert.equal(stampPictureId(step, 'visited'), 'seen')
  })

  it('never lets one picture stand in for the other outcome', () => {
    assert.equal(stampPictureId({ passedAssetId: 'won' }, 'visited'), null)
    assert.equal(stampPictureId({ visitedAssetId: 'seen' }, 'passed'), null)
  })

  it('has no picture when none is set, empty or null', () => {
    assert.equal(stampPictureId({}, 'passed'), null)
    assert.equal(stampPictureId({ passedAssetId: '' }, 'passed'), null)
    assert.equal(stampPictureId({ passedAssetId: null }, 'passed'), null)
  })
})
