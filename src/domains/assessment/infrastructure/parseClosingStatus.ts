import { ContractError, Issues, isRecord, kindOf } from '../../../shared/api/contract.ts'
import {
  CLOSING_REASONS,
  ELIGIBILITY_STATES,
  FINAL_STATUSES,
  type Attempts,
  type CheckinOutcome,
  type ClosingEligibility,
  type ClosingOutcome,
  type ClosingReasonCode,
  type ClosingStatus,
} from '../domain/closingStatus.ts'
import type { AssessmentListItem } from '../domain/types.ts'

// GET /trainer/closing, checked at the edge.
const ENDPOINT = 'GET /trainer/closing'

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value)

const reasonOf = (value: unknown): ClosingReasonCode | null =>
  isOneOf(CLOSING_REASONS, value) ? value : null

const attemptsOf = (value: unknown): Attempts | null =>
  isRecord(value) && Number.isInteger(value.used) && Number.isInteger(value.max)
    ? { used: value.used as number, max: value.max as number }
    : null

const operatorOf = (value: unknown): 'gt' | 'gte' | null =>
  value === 'gt' || value === 'gte' ? value : null

const itemOf = (value: unknown): AssessmentListItem | null =>
  isRecord(value) &&
  value.purpose === 'final' &&
  typeof value.title === 'string' &&
  Number.isInteger(value.section_count) &&
  Number.isInteger(value.item_count) &&
  attemptsOf(value.attempts) !== null
    ? (value as unknown as AssessmentListItem)
    : null

const parseOutcome = (value: unknown, issues: Issues): ClosingOutcome | null => {
  if (value === null || value === undefined) return null
  if (!issues.record('outcome', value)) return null
  const final = value.final
  if (!issues.record('outcome.final', final)) return null
  // A status a newer backend adds is not one this app can play: no journey rather than a guess.
  if (!isOneOf(FINAL_STATUSES, final.status)) return null
  let checkin: CheckinOutcome | null = null
  if (isRecord(value.checkin)) {
    const c = value.checkin
    const attempts = attemptsOf(c.attempts)
    if (
      isOneOf(['not_taken', 'passed', 'not_passed'] as const, c.status) &&
      attempts &&
      typeof c.pass_percent === 'number' &&
      (c.pass_operator === 'gt' || c.pass_operator === 'gte')
    )
      checkin = {
        status: c.status,
        percent: typeof c.percent === 'string' ? c.percent : null,
        passPercent: c.pass_percent,
        passOperator: c.pass_operator,
        attempts,
      }
  }
  const gate = isRecord(value.scorm_gate) ? value.scorm_gate : {}
  return {
    checkin,
    final: {
      status: final.status,
      reason: reasonOf(final.reason),
      attempts: attemptsOf(final.attempts),
      percent: typeof final.percent === 'string' ? final.percent : null,
      passPercent: typeof final.pass_percent === 'number' ? final.pass_percent : null,
      passOperator: operatorOf(final.pass_operator),
    },
    scormGate: {
      satisfied: typeof gate.satisfied === 'boolean' ? gate.satisfied : null,
      reason:
        gate.reason === 'passed_checkin' || gate.reason === 'not_checked' ? gate.reason : null,
    },
  }
}

const parseEligibility = (value: unknown): ClosingEligibility | null =>
  isRecord(value) &&
  isOneOf(ELIGIBILITY_STATES, value.state) &&
  Number.isInteger(value.remaining_count) &&
  (value.remaining_count as number) >= 0 &&
  typeof value.evaluated_at === 'string'
    ? {
        state: value.state,
        remainingCount: value.remaining_count as number,
        evaluatedAt: value.evaluated_at,
      }
    : null

export const parseClosingStatus = (value: unknown, endpoint = ENDPOINT): ClosingStatus => {
  if (!isRecord(value))
    throw new ContractError(endpoint, [`body: expected an object, got ${kindOf(value)}`])
  const issues = new Issues()
  issues.boolean('enforced', value.enforced)
  issues.boolean('preview', value.preview)
  issues.boolean('available', value.available)
  const outcome = parseOutcome(value.outcome, issues)
  let progress: ClosingStatus['progress'] = null
  if (isRecord(value.progress)) {
    if (Number.isInteger(value.progress.completed) && Number.isInteger(value.progress.total))
      progress = {
        completed: value.progress.completed as number,
        total: value.progress.total as number,
      }
    else issues.add('progress', 'two counts', value.progress)
  }
  issues.settle(endpoint)
  return {
    enforced: value.enforced === true,
    preview: value.preview === true,
    available: value.available === true,
    reason: reasonOf(value.reason),
    progress,
    final: isRecord(value.final)
      ? { attempts: attemptsOf(value.final.attempts), item: itemOf(value.final) }
      : null,
    outcome,
    eligibility: parseEligibility(value.eligibility),
  }
}
