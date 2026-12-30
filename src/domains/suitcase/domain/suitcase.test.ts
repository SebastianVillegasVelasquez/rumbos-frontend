import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import { bagSteps, doneKeys, isKeepsake } from './suitcase.ts'

const step = (type: string, key: string, revision = 1) =>
  ({ type, key, title: key, revision, mandatory: true }) as unknown as WelcomeStep

const flow = [
  step('html', 'a'),
  step('moodle_activity', 'b'),
  step('assessment', 'exam'),
  step('stamp', 'seal'),
  step('video', 'c'),
]

describe('the suitcase', () => {
  it('counts everything the closing gives, and not the greeting', () => {
    const all = [step('welcome', 'hi'), ...flow, step('quiz', 'q')]
    assert.deepEqual(
      all.filter(isKeepsake).map((item) => item.key),
      ['a', 'b', 'exam', 'seal', 'c', 'q']
    )
  })

  it('holds what was saved or is already done, in flow order', () => {
    const bag = bagSteps(flow, new Set(['c']), new Set(['a', 'seal']))
    assert.deepEqual(
      bag.map((item) => item.key),
      ['a', 'seal', 'c']
    )
    assert.deepEqual(bagSteps(flow, new Set(), new Set()), [])
  })

  it('holds the exam only when it was passed, whatever was saved or submitted', () => {
    const has = (passed: boolean | null, done: string[] = [], saved: string[] = []) =>
      bagSteps(flow, new Set(saved), new Set(done), passed).some((item) => item.key === 'exam')
    assert.equal(has(true), true)
    assert.equal(has(false, ['exam'], ['exam']), false)
    // No word from the backend: a submitted exam counts, a saved key does not.
    assert.equal(has(null, ['exam']), true)
    assert.equal(has(null, [], ['exam']), false)
  })

  it('counts a step done only at its current revision', () => {
    const raised = [step('html', 'a', 2), step('html', 'b', 1)]
    const entries = [
      { stepKey: 'a', revision: 1 },
      { stepKey: 'b', revision: 1 },
    ]
    assert.deepEqual([...doneKeys(raised, entries)], ['b'])
  })
})
