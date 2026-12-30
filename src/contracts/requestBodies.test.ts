import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import {
  assessmentApi,
  REPORT_NOTE_MAX,
  reportText,
  sendReport,
} from '../domains/assessment/infrastructure/api.ts'
import { setJourneyTextField } from '../domains/assessment/domain/journeyTexts.ts'
import { setPolicy, setRules } from '../domains/assessment/domain/trainingForm.ts'
import { realCourseMapApi } from '../shared/api/courseMapApi.ts'
import type { AppearanceUpdate, MapSettings } from '../shared/model/maps.ts'
import { trainerApi } from '../domains/trainer/infrastructure/api.ts'
import { practiceExamples } from '../domains/trainer/fixtures/practiceExamples.ts'
import { createStep } from '../domains/welcome/domain/flowEdit.ts'
import { serializeAppearance } from '../domains/course-map/domain/appearanceWire.ts'
import { esAssessment } from '../i18n/assessment.es.ts'
import { check, requestSchema, SPEC_PATH, specPresent } from './openapiSchema.ts'

// What the front SENDS, against the request schemas of the backend's openapi.json. The
// catalog test covers answers; this one covers bodies, because the backend refuses an
// undeclared field (extra_forbidden) and a body only fails once someone saves.
// Each case runs the real client call with fetch replaced, so the body checked is the
// one that would have gone over the wire, serialization included.

interface Sent {
  method: string
  url: string
  body: unknown
}

const sent: Sent[] = []
// What the stubbed backend answers: a session, so the client can read it.
let reply: unknown = {}
const realFetch = globalThis.fetch

beforeEach(() => {
  sent.length = 0
  reply = practiceExamples().exerciseSession
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({
      method: init?.method ?? 'GET',
      url: String(url),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    })
    return new Response(JSON.stringify(reply), { status: 200 })
  }) as typeof fetch
})
afterEach(() => {
  globalThis.fetch = realFetch
})

const lastBody = (): unknown => {
  const last = sent.at(-1)
  assert.ok(last, 'the call sent no request')
  return last.body
}

const UUID = '3f2b8c1e-5a47-4d6e-9b0a-1c2d3e4f5a6b'

// A map the way the editor leaves it: everything on, a check-in step, both forms chosen.
const editedSettings = (): MapSettings => {
  const base: MapSettings = {
    schemaVersion: 1,
    mode: 'guided',
    fit: 'fit-width',
    initialView: null,
    path: { visible: true, style: 'dashed', color: null, animated: true },
    ambient: { kind: 'none', intensity: 0 },
    intro: 'none',
    trainer: { enabled: true, language: 'en', level: 'A1' },
    assessments: null,
  }
  let settings = setPolicy(base, { enabled: true, passPercent: 70, passOperator: 'gte' })
  settings = setRules(settings, 'check_in', { formId: 'a1-form-a', maxAttempts: 2 })
  settings = setRules(settings, 'final', { formId: 'a1-form-a', timeLimitMin: 45 })
  const step = createStep('assessment', [], {
    welcome: 'B',
    video: 'V',
    html: 'T',
    pdf: 'D',
    quiz: 'Q',
    assessment: 'A',
    moodle_activity: 'M',
  })
  return { ...settings, welcome: { enabled: true, steps: [step] } as MapSettings['welcome'] }
}

const putAppearance = async (settings: MapSettings) => {
  const input: AppearanceUpdate = { settings, defaultSkinId: null, skinRules: [] }
  await realCourseMapApi.updateAppearance(UUID, serializeAppearance(input), 1)
  return lastBody()
}

describe('request bodies against openapi.json', () => {
  it('has the spec to compare with', () => {
    assert.ok(
      specPresent,
      `openapi.json not found at ${SPEC_PATH}: copy the backend export (contracts/README.md)`
    )
  })

  it('PUT /course-maps/{id}/appearance: a map with the trainer and both exams set up', async () => {
    const schema = requestSchema('PUT', '/course-maps/{course_map_id}/appearance')
    assert.deepEqual(check(await putAppearance(editedSettings()), schema, 'body'), [])
  })

  it('PUT /course-maps/{id}/appearance: a Moodle activity in the welcome and the closing flow', async () => {
    const schema = requestSchema('PUT', '/course-maps/{course_map_id}/appearance')
    const labels = {
      welcome: 'B',
      video: 'V',
      html: 'T',
      pdf: 'D',
      quiz: 'Q',
      assessment: 'A',
      moodle_activity: 'M',
    }
    const welcomeStep = { ...createStep('moodle_activity', [], labels), cmid: 41 }
    const closingSteps = [
      { ...createStep('moodle_activity', [], labels, undefined, 'closing'), cmid: 42 },
      createStep('assessment', [], labels, undefined, 'closing'),
    ]
    const settings = {
      ...editedSettings(),
      welcome: { enabled: true, steps: [welcomeStep] } as MapSettings['welcome'],
      closing: { enabled: true, steps: closingSteps } as MapSettings['closing'],
    }
    assert.deepEqual(check(await putAppearance(settings), schema, 'body'), [])
    // The step is sent as the contract names it: a cmid, a title, nothing else of its own.
    const sent = (lastBody() as { settings: { closing: { steps: Record<string, unknown>[] } } })
      .settings.closing.steps[0]
    assert.deepEqual(Object.keys(sent).sort(), [
      'cmid',
      'key',
      'mandatory',
      'revision',
      'title',
      'type',
    ])
  })

  it('PUT /course-maps/{id}/appearance: a cmid of 0 (no activity chosen) is refused by the spec', async () => {
    const schema = requestSchema('PUT', '/course-maps/{course_map_id}/appearance')
    const labels = {
      welcome: 'B',
      video: 'V',
      html: 'T',
      pdf: 'D',
      quiz: 'Q',
      assessment: 'A',
      moodle_activity: 'M',
    }
    const unchosen = createStep('moodle_activity', [], labels)
    const settings = {
      ...editedSettings(),
      welcome: { enabled: true, steps: [unchosen] } as MapSettings['welcome'],
    }
    const problems = check(await putAppearance(settings), schema, 'body')
    assert.ok(
      problems.some((problem) => problem.includes('cmid')),
      problems.join('; ')
    )
  })

  it('PUT /course-maps/{id}/appearance: the congratulations texts, set and null', async () => {
    const schema = requestSchema('PUT', '/course-maps/{course_map_id}/appearance')
    const custom = {
      ...editedSettings(),
      congratulations: {
        checkin: { title: '¡Bravo!', body: 'Sacaste {score} de {threshold}.', ctaLabel: null },
        final: null,
      },
    }
    assert.deepEqual(check(await putAppearance(custom), schema, 'body'), [])
    assert.deepEqual(
      (lastBody() as { settings: { congratulations: unknown } }).settings.congratulations,
      custom.congratulations
    )
    const none = { ...editedSettings(), congratulations: null }
    assert.deepEqual(check(await putAppearance(none), schema, 'body'), [])
  })

  it('PUT /course-maps/{id}/appearance: the journey texts survive the editor’s save', async () => {
    const schema = requestSchema('PUT', '/course-maps/{course_map_id}/appearance')
    // As the editor leaves them: typed field by field, one cleared back to the default.
    let settings: MapSettings = {
      ...editedSettings(),
      failure: null,
      exhausted: null,
      routeInstructions: null,
    }
    settings = setJourneyTextField(settings, 'failure', 'title', 'Casi')
    settings = setJourneyTextField(
      settings,
      'failure',
      'body',
      'Intento {attempt} de {attempts_max}: quedan {attempts_left}. Mínimo {threshold}.'
    )
    settings = setJourneyTextField(settings, 'exhausted', 'body', 'Habla con tu tutor.')
    settings = setJourneyTextField(settings, 'routeInstructions', 'ctaLabel', 'Vamos')
    assert.deepEqual(check(await putAppearance(settings), schema, 'body'), [])
    const sentSettings = () => (lastBody() as { settings: MapSettings }).settings
    assert.deepEqual(sentSettings().failure, {
      title: 'Casi',
      body: 'Intento {attempt} de {attempts_max}: quedan {attempts_left}. Mínimo {threshold}.',
    })
    assert.deepEqual(sentSettings().exhausted, { body: 'Habla con tu tutor.' })
    assert.deepEqual(sentSettings().routeInstructions, { ctaLabel: 'Vamos' })

    // Saving something else afterwards keeps all three.
    await putAppearance({ ...settings, mode: 'explorative' })
    for (const block of ['failure', 'exhausted', 'routeInstructions'] as const)
      assert.deepEqual(sentSettings()[block], settings[block], block)

    const cleared = setJourneyTextField(settings, 'exhausted', 'body', '')
    assert.deepEqual(check(await putAppearance(cleared), schema, 'body'), [])
    assert.equal(sentSettings().exhausted, null)
  })

  it('PUT /course-maps/{id}/appearance: no journey text key for a backend without them', async () => {
    await putAppearance(editedSettings())
    const sentSettings = (lastBody() as { settings: object }).settings
    for (const key of ['failure', 'exhausted', 'routeInstructions'])
      assert.equal(key in sentSettings, false, key)
  })

  it('PUT /course-maps/{id}/appearance: a map whose assessments were never set', async () => {
    const schema = requestSchema('PUT', '/course-maps/{course_map_id}/appearance')
    const plain = { ...editedSettings(), assessments: null, welcome: undefined }
    assert.deepEqual(check(await putAppearance(plain), schema, 'body'), [])
  })

  it('POST /trainer/sessions', async () => {
    await trainerApi.start('demo-grammar')
    assert.deepEqual(lastBody(), { activity_id: 'demo-grammar' })
    assert.deepEqual(check(lastBody(), requestSchema('POST', '/trainer/sessions'), 'body'), [])
  })

  it('POST /trainer/sessions/{id}/answers', async () => {
    const session = practiceExamples().exerciseSession
    await trainerApi.start('demo-grammar')
    reply = practiceExamples().wrongAnswer
    await trainerApi.answer(session.session_id, {
      attempt_id: UUID,
      step_id: 't.mcq',
      response: { option_id: 'a' },
    })
    const schema = requestSchema('POST', '/trainer/sessions/{session_id}/answers')
    assert.deepEqual(check(lastBody(), schema, 'body'), [])
  })

  it('PUT /trainer/attempts/{id}/answers', async () => {
    reply = {}
    await assessmentApi.save(UUID, [{ item_id: 'item-1', response: { choice: 'a' } as never }])
    const schema = requestSchema('PUT', '/trainer/attempts/{attempt_id}/answers')
    assert.deepEqual(check(lastBody(), schema, 'body'), [])
  })

  it('POST /trainer/reports', async () => {
    await sendReport({
      activity_id: 'a1-greetings',
      step_id: null,
      text: reportText('No se entiende', 'x'.repeat(REPORT_NOTE_MAX)),
    })
    assert.deepEqual(check(lastBody(), requestSchema('POST', '/trainer/reports'), 'body'), [])
  })

  it('a report says the reason, then the note, within what the backend stores', () => {
    assert.equal(reportText('Otro', '  '), 'Otro')
    assert.equal(reportText('Otro', ' dos respuestas '), 'Otro: dos respuestas')
    for (const reason of Object.values(esAssessment.report.reasons))
      assert.ok(
        reportText(reason, 'x'.repeat(REPORT_NOTE_MAX)).endsWith('x'.repeat(REPORT_NOTE_MAX))
      )
  })

  it('POST /trainer/vocabulary/{id}/review', async () => {
    await trainerApi.review(UUID, { knew_it: true })
    const schema = requestSchema('POST', '/trainer/vocabulary/{entry_id}/review')
    assert.deepEqual(check(lastBody(), schema, 'body'), [])
  })

  it('a body that drifts from the schema is reported', () => {
    // The body the editor used to send: snake_case where the contract has camelCase.
    const drifted = {
      settings: {
        assessments: {
          enabled: true,
          check_in: { form_id: 'a1-form-a', max_attempts: 1, time_limit_min: 60 },
          pass_percent: 80,
          pass_operator: 'gt',
        },
      },
    }
    const problems = check(
      drifted,
      requestSchema('PUT', '/course-maps/{course_map_id}/appearance'),
      'body'
    )
    assert.ok(problems.includes('body.settings.assessments.check_in: not in the schema'))
    assert.ok(problems.includes('body.settings.assessments.pass_percent: not in the schema'))
    assert.ok(problems.includes('body.settings.assessments.pass_operator: not in the schema'))
  })
})
