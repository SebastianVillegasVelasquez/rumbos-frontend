import type { MapAssessments } from '../../../shared/model/assessments.ts'
import type { MapSettings } from '../../../shared/model/maps.ts'

// The assessments' defaults, apart from the editor's form: the student's journey
// reads them too, and must not load the editor's code for it.

// No form is chosen for the author: an empty formId means "not selected yet", and a
// map with the assessments on cannot be saved until each purpose has one.
export const NO_FORM = ''

export const defaultAssessments = (): MapAssessments => ({
  enabled: false,
  checkIn: { formId: NO_FORM, maxAttempts: 1, timeLimitMin: 60 },
  final: { formId: NO_FORM, maxAttempts: 3, timeLimitMin: 60 },
  passPercent: 80,
  passOperator: 'gt',
  exemption: { enabled: true },
})

export const assessmentsOf = (settings: MapSettings): MapAssessments => {
  const base = defaultAssessments()
  const given: Partial<MapAssessments> = settings.assessments ?? {}
  return {
    ...base,
    ...given,
    checkIn: { ...base.checkIn, ...given.checkIn },
    final: { ...base.final, ...given.final },
    exemption: { ...base.exemption, ...given.exemption },
  }
}
