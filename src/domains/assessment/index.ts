export { classifyFailure } from './application/failure.ts'
export {
  checkTrainingSettings,
  issueMessage,
  issuesFromError,
  type SettingsIssue,
  stepIndexOf,
} from './application/settingsIssues.ts'
export { useAssessmentForms } from './application/useAssessmentForms.ts'
export { useClosingProgress } from './application/useClosingProgress.ts'
export {
  CLOSING_STATUS_KEY,
  closingApi,
  useClosingChecks,
  useClosingStatus,
} from './application/useClosingStatus.ts'
export { useSettingsIssues } from './application/useSettingsIssues.ts'
export { pairUp, splitTemplate, unpair } from './domain/answers.ts'
export {
  closingStepsFor,
  congratulationsValues,
  finalPassed,
  isFinalStep,
  stageOf,
} from './domain/closingJourney.ts'
export {
  type ClosingFlowState,
  closingFlowStateOf,
  closingPlaceOf,
  entriesToOpenWith,
  requiredContentDone,
} from './domain/closingResume.ts'
export type { ClosingStatus } from './domain/closingStatus.ts'
export { finalOfferOf } from './domain/finalOffer.ts'
export { type JourneyScreen, markScreenSeen, wasScreenSeen } from './domain/journeyScreens.ts'
export {
  initialSim,
  simAllDone,
  simAttempt,
  simCheckin,
  simExhausted,
  simLastFailure,
  simPassed,
  type SimRules,
  simRulesOf,
  type SimState,
  simStatus,
  simWelcomeDone,
  simWelcomeSteps,
} from './domain/journeySimulation.ts'
export { failureText, type JourneySettings, routeInstructionsText } from './domain/journeyTexts.ts'
export { reasonOfLockedCode, reasonText, type UnavailableReason } from './domain/lockedReason.ts'
export { formatClock } from './domain/serverClock.ts'
export { type SimulatedOutcome, simulateResult } from './domain/simulation.ts'
export { assessmentsOf, enableAssessments, trainingSupported } from './domain/trainingForm.ts'
export type {
  AssessmentListItem,
  AssessmentPurpose,
  EnabledAssessmentList,
} from './domain/types.ts'
export { assessmentApi } from './infrastructure/api.ts'
