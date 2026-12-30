import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { RenderableBubble } from '../../../shared/model/bubbles.ts'
import { walkedTrail } from './trail.ts'
import type { VisualState } from './visualState.ts'

const stops = (...states: VisualState[]) =>
  states.map((state, i) => ({
    id: String(i),
    activityId: i + 1,
    sequence: i,
    state,
  })) as unknown as (RenderableBubble & { state: VisualState })[]

const ids = (list: { id: string }[]) => list.map((stop) => stop.id)

describe('walkedTrail', () => {
  it('shows the walked stops and the next one only', () => {
    const list = stops('complete', 'next', 'locked', 'locked')
    assert.deepEqual(ids(walkedTrail(list, (s) => s.state)), ['0', '1'])
  })

  it('keeps a blocked next stop and anything completed further along', () => {
    const list = stops('complete', 'locked', 'locked', 'complete')
    assert.deepEqual(ids(walkedTrail(list, (s) => s.state)), ['0', '1', '3'])
  })

  it('shows everything once the route is done', () => {
    const list = stops('complete', 'untracked')
    assert.equal(walkedTrail(list, (s) => s.state).length, 2)
  })
})
