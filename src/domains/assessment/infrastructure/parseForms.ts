import { ContractError, Issues, isRecord, kindOf } from '../../../shared/api/contract.ts'
import { FORM_PUBLICATION_STATES, FORM_PURPOSES, type AssessmentForm } from '../domain/forms.ts'

export const FORMS_ENDPOINT = 'GET /trainer/assessments/forms'

// Checked at the edge, like the catalog: a list the picker cannot read is a ContractError
// naming the endpoint and the fields, not an empty picker.
export const parseForms = (value: unknown, endpoint = FORMS_ENDPOINT): AssessmentForm[] => {
  if (!Array.isArray(value))
    throw new ContractError(endpoint, [`body: expected an array, got ${kindOf(value)}`])
  const issues = new Issues()
  value.forEach((item, index) => {
    const path = `[${index}]`
    if (!isRecord(item)) return issues.add(path, 'an object', item)
    issues.string(`${path}.id`, item.id)
    issues.string(`${path}.title`, item.title)
    if (item.language !== undefined) issues.string(`${path}.language`, item.language)
    if (item.level !== undefined) issues.string(`${path}.level`, item.level)
    if (item.purpose !== undefined) issues.oneOf(`${path}.purpose`, item.purpose, FORM_PURPOSES)
    issues.oneOf(`${path}.publication_state`, item.publication_state, FORM_PUBLICATION_STATES)
  })
  issues.settle(endpoint)
  return value as AssessmentForm[]
}
