import type { AssessmentListItem } from './types.ts'

// What GET /trainer/closing says: whether the final exam of the closing flow may be
// started, why not, how much required content is done, and how the student's journey through
// the two exams stands (`outcome`, absent while the backend's gate is off). The backend's
// word is the only source of the journey: nothing here is worked out from a score.

export const CLOSING_REASONS = [
  'not_enabled',
  'no_final_step',
  'form_unavailable',
  'already_passed',
  'no_attempts_left',
  'scorm_incomplete',
  'progress_unavailable',
  'user_unlinked',
] as const
export type ClosingReasonCode = (typeof CLOSING_REASONS)[number]

export const FINAL_STATUSES = [
  'required',
  'not_required_passed_checkin',
  'passed',
  'exhausted',
  'locked',
] as const
export type FinalStatus = (typeof FINAL_STATUSES)[number]

export type CheckinStatus = 'not_taken' | 'passed' | 'not_passed'

export interface Attempts {
  used: number
  max: number
}

export interface CheckinOutcome {
  status: CheckinStatus
  // The score of the attempt that decided it, as the exam reports it (two decimals); null before
  // any attempt. Shown, never compared: `status` decides.
  percent: string | null
  passPercent: number
  passOperator: 'gt' | 'gte'
  attempts: Attempts
}

export interface FinalOutcome {
  status: FinalStatus
  reason: ClosingReasonCode | null
  attempts: Attempts | null
  // The score of the final attempt that decides (the passing one, else the best) and the rule
  // it was graded with; with no final sat, no score and the map's rule. All null without a
  // final exam. Shown, never compared: `status` decides.
  percent: string | null
  passPercent: number | null
  passOperator: 'gt' | 'gte' | null
}

export interface ClosingOutcome {
  checkin: CheckinOutcome | null
  final: FinalOutcome
  // Whether the SCORM condition of the gate is met; `passed_checkin` when a passed check-in met
  // it. `not_checked`: the backend runs in observe mode and does not check the content, so what
  // waits for the content is decided on screen (closingResume.ts).
  scormGate: { satisfied: boolean | null; reason: 'passed_checkin' | 'not_checked' | null }
}

export const ELIGIBILITY_STATES = [
  'not_configured',
  'content_incomplete',
  'eligible',
  'in_progress',
  'finished',
  'exhausted',
] as const
export type EligibilityState = (typeof ELIGIBILITY_STATES)[number]

// Derived by the backend from Moodle completion on every read (contract C6), never a stored
// event. Counts only: which activity is left is for the server's logs, not for a student.
export interface ClosingEligibility {
  state: EligibilityState
  remainingCount: number
  evaluatedAt: string
}

export interface ClosingStatus {
  enforced: boolean
  preview: boolean
  available: boolean
  reason: ClosingReasonCode | null
  progress: { completed: number; total: number } | null
  // The final exam's own state, when the map has one. `item` is its list item: while the gate
  // is on, the backend leaves the final out of GET /trainer/assessments and this is where the
  // exam step finds it. Its `state` ignores the journey: `outcome.final.status` decides.
  final: { attempts: Attempts | null; item: AssessmentListItem | null } | null
  // Null while the gate is off, or from an older backend.
  outcome: ClosingOutcome | null
  // Null from a backend that does not derive it yet, or a state this app does not know: then
  // the journey falls back to what it did before (closingResume.ts), never to a guess.
  eligibility: ClosingEligibility | null
}
