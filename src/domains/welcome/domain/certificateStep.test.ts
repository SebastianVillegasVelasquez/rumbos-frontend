import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { es } from '../../../i18n/es.ts'
import { closingFlowStateOf, entriesAfterFinish } from '../../assessment/domain/closingResume.ts'
import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import {
  clearHostActivities,
  getActivityView,
  markActivityOpening,
  setHostActivityClosed,
  setHostActivityOpened,
  setHostActivityOpenFailed,
} from '../../embed/application/hostActivities.ts'
import { activityStepModel } from './activityStepView.ts'
import {
  createFlowState,
  flowReducer,
  gateOf,
  newCompletions,
  toStepInfo,
  type FlowStepInfo,
} from '../../flow/domain/flowReducer.ts'
import { waitingText } from './waitingText.ts'

// The certificate step as the student meets it: its button, the "not yet" state and when it
// counts as done.

const text = es.flow.activity
const CMID = 44
const step = (key: string, type: FlowStepInfo['type']): FlowStepInfo => ({
  key,
  type,
  mandatory: true,
  revision: 1,
  minSeconds: 0,
  needsAck: false,
})
const start = () =>
  createFlowState(
    [step('content001', 'html'), step('cert000001', 'moodle_activity')],
    [{ stepKey: 'content001', revision: 1, method: 'completed' }],
    'normal'
  )
const model = () =>
  activityStepModel({
    capability: true,
    view: getActivityView(CMID),
    silent: false,
    certificate: true,
  })

describe('the certificate step', () => {
  beforeEach(clearHostActivities)

  it('offers "Abrir certificado"', () => {
    assert.equal(text[model().openLabel!], 'Abrir certificado')
    assert.equal(waitingText(start(), true), es.flow.waiting.certificate)
  })

  it('forbidden is a neutral "not yet": no way out that would complete it', () => {
    markActivityOpening(CMID)
    setHostActivityOpenFailed(CMID, 'forbidden')
    const locked = model()
    assert.equal(locked.message, 'certificate_locked')
    assert.equal(
      text.messages[locked.message],
      'Tu certificado aún no está disponible. Se habilita cuando completas el curso.'
    )
    assert.equal(locked.escape, false)
    assert.equal(locked.unavailable, false)
    assert.equal(locked.seen, false)
    assert.equal(text[locked.openLabel!], 'Reintentar')
    assert.equal(locked.openDisabled, false)
  })

  it('no failed open completes it, whatever the reason', () => {
    const views = [
      ...(['forbidden', 'not_found', 'unsupported'] as const).map((reason) => ({
        capability: true,
        silent: false,
        view: { status: 'failed' as const, reason },
      })),
      { capability: true, silent: true, view: { status: 'opening' as const } },
      { capability: false, silent: false, view: { status: 'idle' as const } },
    ]
    for (const input of views) {
      const result = activityStepModel({ ...input, certificate: true })
      assert.equal(result.seen, false)
      assert.equal(result.unavailable, false)
      assert.equal(result.escape, false)
      assert.ok(text.messages[result.message])
      assert.doesNotMatch(text.messages[result.message], /puedes continuar/i)
    }
  })

  it('forbidden does not enable Continue, and "Atrás" still works', () => {
    const state = start()
    assert.equal(gateOf(state).canContinue, false)
    assert.deepEqual(flowReducer(state, { type: 'next' }), state)
    assert.equal(flowReducer(state, { type: 'back' }).index, 0)
  })

  it('leaving for the map records nothing', () => {
    const before = start()
    const left = flowReducer(before, { type: 'close' })
    assert.equal(left.finished, true)
    assert.deepEqual(newCompletions(before, left), [])
    assert.equal(left.done.cert000001, undefined)
  })

  it('is done only after opened and then closed', () => {
    let state = start()
    // Closed without having been on screen: nothing.
    setHostActivityClosed(CMID)
    markActivityOpening(CMID)
    setHostActivityClosed(CMID)
    assert.equal(model().seen, false)
    setHostActivityOpened(CMID)
    assert.equal(model().seen, false)
    setHostActivityClosed(CMID)
    assert.equal(model().seen, true)
    assert.equal(text.messages[model().message], 'Ya viste esta actividad.')

    const before = state
    state = flowReducer(state, { type: 'activity-seen' })
    state = flowReducer(state, { type: 'next' })
    assert.equal(state.finished, true)
    assert.deepEqual(newCompletions(before, state), [
      { stepKey: 'cert000001', revision: 1, method: 'completed' },
    ])
  })

  it('claims no issue and no download anywhere', () => {
    const copy = [
      text.certificate,
      text.messages.certificate_locked,
      text.messages.certificate_failed,
      es.flow.waiting.certificate,
    ].join(' ')
    assert.doesNotMatch(copy, /emitid|descarg|expedid|generad/i)
  })

  it('any other activity keeps the way out on forbidden', () => {
    markActivityOpening(CMID)
    setHostActivityOpenFailed(CMID, 'forbidden')
    const other = activityStepModel({
      capability: true,
      view: getActivityView(CMID),
      silent: false,
    })
    assert.equal(other.message, 'forbidden')
    assert.equal(other.escape, true)
  })
})

describe('an optional certificate', () => {
  const certificates = new Set([CMID])
  const configured = (key: string, extra: object) =>
    ({ key, title: key, mandatory: true, revision: 1, ...extra }) as WelcomeStep
  const content = configured('content001', {
    type: 'html',
    html: '',
    css: null,
    ack: null,
    minSeconds: 0,
  })
  const optional = configured('cert000001', {
    type: 'moodle_activity',
    cmid: CMID,
    mandatory: false,
  })
  const list = [content, optional]
  const infos = list.map((item) => toStepInfo(item, certificates))
  const seenContent = [{ stepKey: 'content001', revision: 1, method: 'completed' as const }]

  it('leaves the closing incomplete until it is opened, so the card stays', () => {
    assert.equal(closingFlowStateOf(list, seenContent, certificates), 'in_progress')
    // "Terminar" without opening it records nothing.
    const before = createFlowState(infos, seenContent, 'normal')
    const after = flowReducer(before, { type: 'next' })
    assert.equal(after.finished, true)
    assert.deepEqual(newCompletions(before, after), [])
  })

  it('is where the card brings the student back, and is recorded once seen', () => {
    const before = createFlowState(infos, seenContent, 'normal')
    assert.equal(before.index, 1)
    let after = flowReducer(before, { type: 'activity-seen' })
    after = flowReducer(after, { type: 'next' })
    assert.deepEqual(newCompletions(before, after), [
      { stepKey: 'cert000001', revision: 1, method: 'completed' },
    ])
  })

  it('alone in a closing, closing the flow does not mark it', () => {
    assert.deepEqual(entriesAfterFinish([optional], [], [], certificates), [])
  })
})

describe('where the card brings a student back', () => {
  it('the first mandatory step left, not the first step', () => {
    const three = ['one0000001', 'two0000001', 'three00001'].map((key) => step(key, 'html'))
    const done = ['one0000001', 'two0000001'].map((stepKey) => ({
      stepKey,
      revision: 1,
      method: 'completed' as const,
    }))
    assert.equal(createFlowState(three, done, 'normal').index, 2)
  })
})
