import type { WelcomeStep } from '../../../shared/model/welcome.ts'

// The to-do an author sees after an import (the import warnings flow_quiz_unlinked
// and document_dropped) or once an activity left the course, derived from the flow itself instead of remembered:
// it is true whenever the flow is in that state, so it also catches a step that
// was left unlinked by hand, and it disappears the moment it is fixed.
export type FlowFlag = 'flow_quiz_unlinked' | 'document_dropped' | 'activity_missing'

export const flowFlags = (
  steps: readonly WelcomeStep[],
  // Asset ids of documents the server can serve; undefined while not known.
  availableDocuments: ReadonlySet<string> | undefined,
  // Course module ids of the course's activities; undefined while not known.
  courseActivities?: ReadonlySet<number>
): FlowFlag[] => {
  const flags: FlowFlag[] = []
  if (steps.some((step) => step.type === 'quiz' && step.cmid === null))
    flags.push('flow_quiz_unlinked')
  if (
    steps.some(
      (step) =>
        step.type === 'pdf' &&
        (step.assetId === '' ||
          (availableDocuments !== undefined && !availableDocuments.has(step.assetId)))
    )
  )
    flags.push('document_dropped')
  if (
    courseActivities !== undefined &&
    // Zero is a step whose activity is still to be chosen, which has its own message.
    steps.some(
      (step) => step.type === 'moodle_activity' && step.cmid > 0 && !courseActivities.has(step.cmid)
    )
  )
    flags.push('activity_missing')
  return flags
}
