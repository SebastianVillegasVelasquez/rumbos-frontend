import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import { isCertificateStep } from '../../flow/index.ts'
import type { ClosingStatus } from './closingStatus.ts'

// Where a student stands in the two journeys, decided only from what the backend said
// (`GET /trainer/closing`), never from a score or a count the client works out. Pure: the
// screens read a stage and show what it says.
//
//   passed check-in  -> congratulations, then the closing flow WITHOUT the final exam
//   not passed       -> the map, then (all required content done) "Continuar al cierre", then
//                       the closing flow WITH the final exam (3 attempts)
//   final passed     -> congratulations
//   attempts spent   -> a screen that sends the student back to the content and to their tutor
//                       (nothing restarts the course)
export type JourneyStage =
  // The check-in was passed: the final exam is not required.
  | 'passed_checkin'
  // The final exam may be sat now.
  | 'final_ready'
  // The final exam is required but the content is not done (or the gate says why not).
  | 'final_locked'
  | 'final_passed'
  | 'exhausted'
  // No outcome: the gate is off, an older backend, or a status this app does not know.
  | 'unknown'

export const stageOf = (status: ClosingStatus | null | undefined): JourneyStage => {
  const final = status?.outcome?.final
  if (!final) return 'unknown'
  switch (final.status) {
    case 'not_required_passed_checkin':
      return 'passed_checkin'
    case 'passed':
      return 'final_passed'
    case 'exhausted':
      return 'exhausted'
    case 'required':
      return 'final_ready'
    case 'locked':
      return 'final_locked'
  }
}

export const isFinalStep = (step: WelcomeStep): boolean =>
  step.type === 'assessment' && step.purpose === 'final'

// The only two ways to the certificate.
const EARNS_CERTIFICATE: readonly JourneyStage[] = ['passed_checkin', 'final_passed']

// Whether the final exam is behind the student; null without the backend's word.
export const finalPassed = (status: ClosingStatus | null | undefined): boolean | null => {
  const stage = stageOf(status)
  return stage === 'unknown' ? null : EARNS_CERTIFICATE.includes(stage)
}

// The steps of the closing flow this student sees. A passed check-in exempts them from the final
// exam, so its step is left out (`final: not_required_passed_checkin`). A certificate step is
// there only after a passed final or a passed check-in, wherever the author put it: "Continuar"
// on the final opens after any submitted attempt, so without this a failed student would walk on
// to it, and with no outcome from the backend nothing is assumed. `certificates` is empty for
// whoever is not a student (an editor's preview sees every step). A flow left with no step is
// skipped, never shown. Moodle's own restriction is what protects the certificate.
export const closingStepsFor = (
  steps: readonly WelcomeStep[],
  status: ClosingStatus | null | undefined,
  certificates: ReadonlySet<number> = new Set()
): WelcomeStep[] => {
  const stage = stageOf(status)
  const earned = EARNS_CERTIFICATE.includes(stage)
  return steps.filter(
    (step) =>
      !(stage === 'passed_checkin' && isFinalStep(step)) &&
      (earned || !isCertificateStep(step, certificates))
  )
}

// What the student has left to finish before the closing opens, for the map's line of progress.
export const remainingContent = (status: ClosingStatus | null | undefined): number | null => {
  const progress = status?.progress
  if (!progress || progress.total < 0 || progress.completed < 0) return null
  return Math.max(0, progress.total - progress.completed)
}

// The values the congratulations screen substitutes: each exam's own score and pass mark, as
// the backend reports them for the attempt that decided it. A final is never filled with the
// check-in's pass mark: the two can differ if the rule changed between them.
export const congratulationsValues = (
  status: ClosingStatus | null | undefined,
  purpose: 'checkin' | 'final'
): { score: string | null; threshold: number | null } => {
  const exam = purpose === 'checkin' ? status?.outcome?.checkin : status?.outcome?.final
  return { score: exam?.percent ?? null, threshold: exam?.passPercent ?? null }
}
