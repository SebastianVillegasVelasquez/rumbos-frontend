import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { WelcomeStep } from '../../shared/model/welcome.ts'
import {
  certificateBeforeFinal,
  certificateCmidsOf,
} from '../../domains/flow/domain/certificate.ts'
import { validateFlow } from '../welcome/flow/flowSteps.ts'
import { createFlowState, flowReducer, toStepInfo } from '../../domains/flow/domain/flowReducer.ts'
import { closingStepsFor } from './closingJourney.ts'
import { closingFlowStateOf, closingPlaceOf, entriesToOpenWith } from './closingResume.ts'
import { simAllDone, simAttempt, simCheckin, simStatus, initialSim } from './journeySimulation.ts'
import type { SimRules } from './journeySimulation.ts'
import type { ClosingStatus, FinalStatus } from './closingStatus.ts'

// Where the certificate step sits in the closing, by how the two exams went.

const base = { mandatory: true, revision: 1 }
const content = {
  ...base,
  type: 'html',
  key: 'content001',
  title: 'Cierre',
  html: '<p>Fin</p>',
  css: null,
  ack: null,
  minSeconds: 0,
} as WelcomeStep
const final = {
  ...base,
  type: 'assessment',
  key: 'final00001',
  title: 'Evaluación final',
  purpose: 'final',
} as WelcomeStep
const certificate = {
  ...base,
  type: 'moodle_activity',
  key: 'cert000001',
  title: 'Certificado',
  cmid: 44,
} as WelcomeStep
const reading = { ...certificate, key: 'reading001', cmid: 41 } as WelcomeStep

const steps = [content, final, certificate]
const certificates = certificateCmidsOf([
  { cmid: 41, modname: 'resource' },
  { cmid: 44, modname: 'customcert' },
])
const status = (value: FinalStatus) =>
  ({ outcome: { final: { status: value } } }) as unknown as ClosingStatus
const keys = (value: FinalStatus, list: WelcomeStep[] = steps) =>
  closingStepsFor(list, status(value), certificates).map((step) => step.key)

describe('the certificate step in the closing', () => {
  it('recognises customcert activities and no other module', () => {
    assert.deepEqual([...certificates], [44])
  })

  it('a passed check-in goes content, then certificate, with no final', () => {
    assert.deepEqual(keys('not_required_passed_checkin'), ['content001', 'cert000001'])
  })

  it('a final not yet passed holds the certificate back', () => {
    assert.deepEqual(keys('required'), ['content001', 'final00001'])
    assert.deepEqual(keys('locked'), ['content001', 'final00001'])
  })

  it('three failed attempts never reach it', () => {
    assert.deepEqual(keys('exhausted'), ['content001', 'final00001'])
  })

  it('a passed final shows it last', () => {
    assert.deepEqual(keys('passed'), ['content001', 'final00001', 'cert000001'])
  })

  it('holds back only certificates, wherever they were put', () => {
    assert.deepEqual(keys('required', [content, final, reading]), [
      'content001',
      'final00001',
      'reading001',
    ])
    assert.deepEqual(keys('required', [certificate, final]), ['final00001'])
    assert.deepEqual(keys('required', [content, certificate]), ['content001'])
  })

  it('without a backend outcome no pass is assumed', () => {
    assert.equal(closingStepsFor(steps, null, certificates).length, 2)
    // Whoever is not a student gets no certificate set, and sees every step.
    assert.equal(closingStepsFor(steps, null).length, 3)
  })

  it('the card stays while the certificate is pending, even when the backend says finished', () => {
    const passed = {
      ...status('passed'),
      eligibility: { state: 'finished', remainingCount: 0, evaluatedAt: '' },
    } as ClosingStatus
    const mine = closingStepsFor(steps, passed, certificates)
    const place = (done: string[]) =>
      closingPlaceOf({
        status: passed,
        flow: closingFlowStateOf(
          mine,
          done.map((stepKey) => ({ stepKey, revision: 1, method: 'completed' as const }))
        ),
        seen: () => true,
      })
    assert.deepEqual(place(['content001', 'final00001']), { kind: 'card' })
    assert.deepEqual(place(['content001', 'final00001', 'cert000001']), { kind: 'none' })
  })

  it('after a failed attempt the flow reads finished and reopens on the final', () => {
    const mine = closingStepsFor(steps, status('required'), certificates)
    const entries = mine.map((step) => ({
      stepKey: step.key,
      revision: 1,
      method: 'completed' as const,
    }))
    assert.equal(closingFlowStateOf(mine, entries), 'finished')
    assert.deepEqual(
      entriesToOpenWith(status('required'), mine, entries).map((entry) => entry.stepKey),
      ['content001']
    )
  })

  it('a pass while the flow is open adds the step and keeps the viewer on the final', () => {
    const before = closingStepsFor(steps, status('required'), certificates)
    let state = createFlowState(
      before.map((s) => toStepInfo(s)),
      [],
      'normal'
    )
    state = flowReducer(state, { type: 'next' })
    state = flowReducer(state, { type: 'assessment-done' })
    const after = closingStepsFor(steps, status('passed'), certificates)
    state = flowReducer(state, { type: 'steps', steps: after.map((s) => toStepInfo(s)) })
    assert.equal(state.steps[state.index].key, 'final00001')
    state = flowReducer(state, { type: 'next' })
    assert.equal(state.steps[state.index].key, 'cert000001')
    assert.equal(state.finished, false)
  })

  it('the simulated journey walks the same three outcomes without Moodle', () => {
    const rules = {
      policy: { pass_percent: 80, pass_operator: 'gte' },
      checkinMaxAttempts: 1,
      finalMaxAttempts: 3,
    } as SimRules
    const seen = (state: ReturnType<typeof initialSim>) =>
      closingStepsFor(steps, simStatus(state, rules, 1), certificates).map((step) => step.key)

    assert.deepEqual(seen(simCheckin(initialSim(), 'pass')), ['content001', 'cert000001'])

    let failed = simAllDone(simCheckin(initialSim(), 'fail'), rules)
    for (let attempt = 0; attempt < 3; attempt++) {
      assert.deepEqual(seen(failed), ['content001', 'final00001'])
      failed = simAttempt(failed, 'fail', rules)
    }
    assert.deepEqual(seen(failed), ['content001', 'final00001'])

    const passed = simAttempt(simAllDone(simCheckin(initialSim(), 'fail'), rules), 'pass', rules)
    assert.deepEqual(seen(passed), ['content001', 'final00001', 'cert000001'])
  })
})

describe('the editor and the certificate', () => {
  it('warns only when a certificate precedes the final', () => {
    assert.equal(certificateBeforeFinal([content, certificate, final], certificates), true)
    assert.equal(certificateBeforeFinal([certificate, final], certificates), true)
    assert.equal(certificateBeforeFinal(steps, certificates), false)
    // No final, nothing to precede; another activity before it is fine.
    assert.equal(certificateBeforeFinal([certificate, content], certificates), false)
    assert.equal(certificateBeforeFinal([reading, final], certificates), false)
  })

  it('warns and does not refuse: the flow stays valid', () => {
    const flow = {
      enabled: true,
      title: null,
      message: null,
      video: null,
      playOnEnter: null,
      show: 'always' as const,
      steps: [certificate, final],
    }
    assert.deepEqual(validateFlow(flow, { flowKey: 'closing' }), [])
  })
})
