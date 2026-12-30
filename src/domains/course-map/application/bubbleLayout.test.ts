import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickSpot, visibleSpots, type BubbleSpot } from './bubbleLayout.ts'

const box = { width: 400, height: 300 }
const spot = (
  id: string,
  state: BubbleSpot['state'],
  x: number,
  y: number,
  r = 20
): BubbleSpot => ({
  id,
  state,
  x,
  y,
  r,
})

describe('bubble spots', () => {
  it('keep only the bubbles that are fully on screen', () => {
    const spots = [
      spot('in', 'available', 200, 150),
      spot('left', 'available', 10, 150),
      spot('below', 'available', 200, 295),
      spot('right', 'available', 395, 150),
    ]
    assert.deepEqual(
      visibleSpots(spots, box).map((item) => item.id),
      ['in']
    )
  })

  it('pick the first on-screen bubble of the wanted state', () => {
    const spots = [
      spot('off', 'complete', -50, 50),
      spot('a', 'complete', 100, 100),
      spot('b', 'complete', 200, 100),
      spot('c', 'locked', 300, 100),
    ]
    assert.equal(pickSpot(spots, box, 'complete')?.id, 'a')
    assert.equal(pickSpot(spots, box, 'locked')?.id, 'c')
  })

  it('say there is none when no bubble of that state is on screen', () => {
    assert.equal(pickSpot([spot('a', 'locked', 100, 100)], box, 'complete'), null)
    assert.equal(pickSpot([], box, 'any'), null)
  })

  it('never point at a bubble that is missing or unknown when any will do', () => {
    const spots = [
      spot('m', 'missing', 100, 100),
      spot('u', 'unknown', 150, 100),
      spot('a', 'available', 200, 100),
    ]
    assert.equal(pickSpot(spots, box, 'any')?.id, 'a')
  })
})
