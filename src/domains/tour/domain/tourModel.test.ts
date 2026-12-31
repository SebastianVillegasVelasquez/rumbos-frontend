import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildTourSteps, initialTourState, tourReducer, type TourState } from './tourModel.ts'

describe('tour steps', () => {
  it('go from the stop to the button that says what comes next', () => {
    assert.deepEqual(buildTourSteps({ tools: true, continueButton: true }), [
      'stop',
      'menu',
      'tools',
      'next',
    ])
  })

  it('leave out the controls a map does not have, without breaking the order', () => {
    assert.deepEqual(buildTourSteps({ tools: false, continueButton: true }), [
      'stop',
      'menu',
      'next',
    ])
    assert.deepEqual(buildTourSteps({ tools: false, continueButton: false }), ['stop', 'menu'])
  })
})

describe('tour reducer', () => {
  const run = (count: number, ...actions: Parameters<typeof tourReducer>[1][]): TourState =>
    actions.reduce((state, action) => tourReducer(state, action, count), initialTourState)

  it('goes forward and back, and never below the first step', () => {
    assert.equal(run(3, { type: 'next' }, { type: 'next' }).index, 2)
    assert.equal(run(3, { type: 'next' }, { type: 'back' }).index, 0)
    assert.equal(run(3, { type: 'back' }).index, 0)
  })

  it('finishes when next is pressed on the last step, and stays on that step', () => {
    const state = run(2, { type: 'next' }, { type: 'next' })
    assert.equal(state.finished, true)
    assert.equal(state.index, 1)
  })

  it('finishes at once when skipped, from any step', () => {
    assert.equal(run(5, { type: 'next' }, { type: 'end' }).finished, true)
    assert.equal(run(5, { type: 'end' }).finished, true)
  })

  it('starts again from the first step when restarted', () => {
    assert.deepEqual(
      run(3, { type: 'next' }, { type: 'end' }, { type: 'restart' }),
      initialTourState
    )
  })
})
