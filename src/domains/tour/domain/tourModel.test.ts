import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { VisualState } from '../../../features/course-map/visualState.ts'
import {
  buildTourSteps,
  initialTourState,
  tourReducer,
  type TourContext,
  type TourState,
} from './tourModel.ts'

const everything: TourContext = {
  levels: true,
  trainer: true,
  tutor: true,
  brujula: true,
  zoom: true,
  view: true,
  fullscreen: true,
  music: true,
  continueButton: true,
  bubbleStates: new Set<VisualState>(['locked', 'next', 'available']),
}
const bare: TourContext = {
  levels: false,
  trainer: false,
  tutor: false,
  brujula: false,
  zoom: false,
  view: false,
  fullscreen: false,
  music: false,
  continueButton: false,
  bubbleStates: new Set<VisualState>(),
}
const ids = (context: TourContext) => buildTourSteps(context).map((step) => step.id)

describe('tour steps', () => {
  it('explain every control of a full map, then the bubbles, then what to do', () => {
    assert.deepEqual(ids(everything), [
      'menu',
      'levels',
      'quests',
      'trainer',
      'tutor',
      'brujula',
      'settings',
      'replay',
      'tools',
      'zoomIn',
      'zoomOut',
      'view',
      'fullscreen',
      'music',
      'bubbles',
      'locked',
      'next',
      'inProgress',
      'complete',
      'goal',
    ])
  })

  it('leave out the controls a map does not have, without breaking the order', () => {
    assert.deepEqual(ids(bare), [
      'menu',
      'quests',
      'settings',
      'replay',
      'tools',
      'bubbles',
      'inProgress',
      'complete',
      'goal',
    ])
  })

  it('explain "locked" only where a bubble is locked, and "next" only with a Continuar button', () => {
    assert.equal(
      ids({ ...everything, bubbleStates: new Set<VisualState>() }).includes('locked'),
      false
    )
    assert.equal(ids({ ...everything, continueButton: false }).includes('next'), false)
  })

  it('open the group of the menu for its cards and the group of the tools for its cards', () => {
    const steps = buildTourSteps(everything)
    const fanOf = (id: string) => steps.find((step) => step.id === id)?.fan
    assert.equal(fanOf('menu'), null)
    assert.equal(fanOf('quests'), 'menu')
    assert.equal(fanOf('replay'), 'menu')
    assert.equal(fanOf('tools'), null)
    assert.equal(fanOf('zoomIn'), 'tools')
    assert.equal(fanOf('music'), 'tools')
    assert.equal(fanOf('bubbles'), null)
  })

  it('always start with the buttons, then the bubbles, and end with the goal', () => {
    for (const context of [everything, bare]) {
      const parts = buildTourSteps(context).map((step) => step.part)
      assert.equal(parts[0], 'buttons')
      assert.equal(parts.at(-1), 'goal')
      assert.deepEqual(
        parts,
        [...parts].sort((a, b) => order(a) - order(b))
      )
    }
  })

  it('have no repeated step', () => {
    const list = ids(everything)
    assert.equal(new Set(list).size, list.length)
  })
})

const order = (part: string) => ['buttons', 'bubbles', 'goal'].indexOf(part)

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
