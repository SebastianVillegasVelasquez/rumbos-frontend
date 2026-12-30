import {
  JOURNEY_PLACEHOLDERS,
  type JourneyBlock,
} from '../domains/assessment/domain/journeyTexts.ts'
import type { MapSettings } from '../shared/model/maps.ts'

// The mock backend's answer to the trainer half of PUT /appearance, shaped like the
// contract's additive fields: a 422 carries errors[] { path, rule, message_key } and a
// save that went through may carry warnings[] of the same shape. Mock only: the real
// server is the authority, and its message keys are not published yet.

export interface WireIssue {
  path: string
  rule: string
  message_key: string
}

// The forms the mock knows. Anything else is "not found", like the real catalog.
export const MOCK_FORMS: readonly string[] = ['a1-form-a']

// `formsGone` (?mockFormsGone=1) stands for a form deleted after it was chosen.
export const trainerSettingsErrors = (settings: MapSettings, formsGone = false): WireIssue[] => {
  const errors: WireIssue[] = []
  const assessments = settings.assessments
  const steps = settings.welcome?.steps ?? []
  const stepIndex = steps.findIndex((step) => step.type === 'assessment')
  // The rule behind the reported failure: a check-in step needs the assessments on.
  if (stepIndex !== -1 && !assessments?.enabled)
    errors.push({
      path: `welcome.steps[${stepIndex}]`,
      rule: 'check_in_requires_assessments',
      message_key: 'assessment_step_needs_check_in',
    })
  if (assessments?.enabled) {
    for (const purpose of ['check_in', 'final'] as const) {
      const key = purpose === 'check_in' ? 'checkIn' : 'final'
      const formId = assessments[key]?.formId
      if (typeof formId !== 'string' || formId === '')
        errors.push({
          path: `assessments.${key}.formId`,
          rule: 'form_required',
          message_key: 'form_required',
        })
      else if (formsGone || !MOCK_FORMS.includes(formId))
        errors.push({
          path: `assessments.${key}.formId`,
          rule: 'form_exists',
          message_key: 'form_not_found',
        })
    }
  }
  return [...errors, ...journeyTextErrors(settings)]
}

// The backend's rules for the journey's texts: plain text, and only each block's placeholders.
const journeyTextErrors = (settings: MapSettings): WireIssue[] =>
  (Object.keys(JOURNEY_PLACEHOLDERS) as JourneyBlock[]).flatMap((block) =>
    Object.entries(settings[block] ?? {}).flatMap(([field, value]) => {
      if (typeof value !== 'string') return []
      const left = JOURNEY_PLACEHOLDERS[block].reduce(
        (rest, name) => rest.split(`{${name}}`).join('|'),
        value
      )
      const rules = [
        ...(/[<>]/.test(value) ? ['journey_text_markup_not_allowed'] : []),
        ...(/[{}]/.test(left) ? ['journey_text_placeholder_unknown'] : []),
      ]
      return rules.map((rule) => ({
        path: `${block}.${field}`,
        rule,
        message_key: `trainer_settings.${rule}`,
      }))
    })
  )

// ?mockTrainerUnpublished=1 stands for "the form is not published yet".
export const trainerSettingsWarnings = (
  settings: MapSettings,
  unpublished: boolean
): WireIssue[] =>
  unpublished && (settings.trainer?.enabled || settings.assessments?.enabled)
    ? [{ path: 'trainer', rule: 'content_published', message_key: 'content_unpublished' }]
    : []
