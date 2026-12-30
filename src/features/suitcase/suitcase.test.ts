import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validated } from '../../contracts/openapiExample.ts'
import type { WelcomeStep } from '../../shared/model/welcome.ts'
import { bagSteps, doneKeys, isKeepsake, parseSuitcase } from './suitcase.ts'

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
  it('reads the backend body, checked against the contract', () => {
    const body = validated('GET', '/trainer/closing/suitcase', 200, {
      items: [{ step_key: 'a', kept_at: '2026-12-18T10:00:00Z' }],
    })
    assert.deepEqual(parseSuitcase(body), ['a'])
  })

  it('refuses a body that is not the contract', () => {
    assert.throws(() => parseSuitcase({ items: [{ kept_at: 'x' }] }))
    assert.throws(() => parseSuitcase(null))
    assert.throws(() => parseSuitcase({}))
  })

  it('takes home content only: an exam or a stamp is a result, never kept', () => {
    assert.deepEqual(
      flow.map((item) => isKeepsake(item)),
      [true, true, false, false, true]
    )
  })

  it('holds what was saved or is already done, never a result, in flow order', () => {
    const bag = bagSteps(flow, new Set(['c', 'exam']), new Set(['a', 'seal']))
    assert.deepEqual(
      bag.map((item) => item.key),
      ['a', 'c']
    )
    assert.deepEqual(bagSteps(flow, new Set(), new Set()), [])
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
