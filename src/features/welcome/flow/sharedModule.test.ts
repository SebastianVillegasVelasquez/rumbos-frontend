import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { es } from '../../../i18n/es.ts'
import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import { parseHostMessage, type CourseState, type HostActivity } from '../../embed/protocol.ts'
import { addStep, canAdd, createStep } from '../editor/flowEdit.ts'
import {
  createFlowState,
  flowReducer,
  gateOf,
  newCompletions,
  toStepInfo,
  type ProgressEntry,
} from '../../../domains/flow/domain/flowReducer.ts'
import { settleSharedModules, sharedModuleStatus } from './sharedModule.ts'

// The shared first module: asked for once per student, whatever the course.

const CMID = 117
const labels = {
  welcome: 'B',
  video: 'V',
  html: 'T',
  pdf: 'D',
  quiz: 'Q',
  assessment: 'A',
  moodle_activity: 'M',
  shared_module: 'S',
}
const make = (type: 'welcome' | 'shared_module' | 'html', key: string): WelcomeStep => {
  const step = { ...createStep(type, [], labels), key }
  return step.type === 'shared_module' ? { ...step, cmid: CMID } : step
}
const WELCOME = make('welcome', 'welcome001')
const MODULE = make('shared_module', 'module0001')

const course = (activity: Partial<HostActivity> | null): CourseState => ({
  schemaVersion: 1,
  courseId: 1,
  generatedAt: '2026-01-01T00:00:00Z',
  sections: [],
  unavailableCmids: [],
  activities: activity
    ? [
        {
          cmid: CMID,
          name: 'Unidad 0',
          modname: 'scorm',
          sectionId: 1,
          url: null,
          availability: 'available',
          availabilityInfo: null,
          completion: 'incomplete',
          ...activity,
        } as HostActivity,
      ]
    : [],
})
const settle = (activity: Partial<HostActivity> | null, entries = [] as ProgressEntry[]) =>
  settleSharedModules([WELCOME, MODULE], entries, course(activity))

describe('what Moodle says about the module', () => {
  const cases: [Partial<HostActivity> | null, string][] = [
    [{}, 'pending'],
    [{ completion: 'complete' }, 'done'],
    [{ completedElsewhere: true }, 'done'],
    [{ completedElsewhere: true, completion: 'failed' }, 'done'],
    [{ completedElsewhere: true, availability: 'hidden' }, 'done'],
    [{ completion: 'failed' }, 'failed'],
    [{ completion: 'none' }, 'untracked'],
    [{ availability: 'restricted' }, 'restricted'],
    [{ availability: 'hidden' }, 'missing'],
    [null, 'missing'],
  ]
  for (const [activity, expected] of cases)
    it(`${JSON.stringify(activity)} is ${expected}`, () =>
      assert.equal(sharedModuleStatus(course(activity), CMID), expected))

  it('has words for every state', () => {
    for (const message of Object.values(es.flow.sharedModule.messages)) assert.ok(message.trim())
  })
})

describe('the path of the student', () => {
  it('asks for the module when it was never done', () => {
    const { steps, credited } = settle({})
    assert.deepEqual(steps, [WELCOME, MODULE])
    assert.deepEqual(credited, [])
  })

  it('leaves it out and records it when it was done in another course', () => {
    const { steps, credited, entries } = settle({ completedElsewhere: true })
    assert.deepEqual(steps, [WELCOME])
    assert.deepEqual(credited, [{ stepKey: MODULE.key, revision: 1, method: 'completed' }])
    assert.deepEqual(entries, credited)
  })

  it('keeps it, done, when it was done in this course', () => {
    const { steps, credited } = settle({ completion: 'complete' })
    assert.deepEqual(steps, [WELCOME, MODULE])
    assert.equal(credited.length, 1)
  })

  it('does not record twice', () => {
    const entries = [{ stepKey: MODULE.key, revision: 1, method: 'completed' as const }]
    const state = course({ completedElsewhere: true })
    assert.deepEqual(settleSharedModules([MODULE], entries, state).credited, [])
  })

  it('leaves out, without a record, what cannot be opened now', () => {
    for (const activity of [null, { availability: 'restricted' as const }]) {
      const { steps, credited } = settle(activity)
      assert.deepEqual(steps, [WELCOME])
      assert.deepEqual(credited, [])
    }
  })

  it('keeps every step while the state of the course is unknown', () => {
    assert.deepEqual(settleSharedModules([WELCOME, MODULE], [], null).steps, [WELCOME, MODULE])
  })
})

describe('the gate of the step', () => {
  const start = (mode: 'normal' | 'preview' = 'normal') =>
    createFlowState([toStepInfo(MODULE)], [], mode, mode === 'preview')

  it('waits for Moodle, not for the click', () => {
    const gate = gateOf(start(), 0)
    assert.equal(gate.satisfied, false)
    assert.equal(gate.waitingFor, 'module')
  })

  it('opens and records when Moodle says it is complete', () => {
    const before = start()
    const after = flowReducer(before, { type: 'module-done' })
    assert.equal(gateOf(after, 0).satisfied, true)
    assert.deepEqual(newCompletions(before, after), [
      { stepKey: MODULE.key, revision: 1, method: 'completed' },
    ])
  })

  it('does not hold the student, nor count as done, when it cannot be confirmed', () => {
    const before = flowReducer(start(), { type: 'unavailable' })
    assert.equal(gateOf(before, 0).satisfied, true)
    const after = flowReducer(before, { type: 'next' })
    assert.deepEqual(newCompletions(before, after), [])
  })

  it('never holds a preview', () => {
    assert.equal(gateOf(start('preview'), 0).satisfied, true)
  })
})

describe('the editor and the contract', () => {
  it('puts it right after the greeting, once', () => {
    const steps = addStep([WELCOME, make('html', 'html000001')], MODULE)
    assert.deepEqual(
      steps.map((step) => step.type),
      ['welcome', 'shared_module', 'html']
    )
    assert.equal(canAdd(steps, 'shared_module'), 'module_exists')
  })

  it('reads completedElsewhere only when it is exactly true', () => {
    const read = (value: unknown) => {
      const state = course({ completedElsewhere: value as true })
      const message = parseHostMessage({ type: 'rumbos:host-state', v: 1, state })
      assert.ok(message && message.type === 'rumbos:host-state')
      return message.state!.activities[0].completedElsewhere
    }
    assert.equal(read(true), true)
    for (const value of [undefined, false, 'true', 1]) assert.equal(read(value), undefined)
  })
})
