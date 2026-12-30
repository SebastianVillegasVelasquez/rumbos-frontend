import type { WelcomeStep } from '../../../shared/model/welcome.ts'

// The closing suitcase: everything a student takes home from the closing flow. The backend stores
// what they kept, except the exam: that one is in the bag when the exam attempts say it was
// passed. Nothing here is a result, and nothing is worked out from the bag.

// All a closing gives; the greeting is nothing to take home.
const KEEPSAKE_TYPES: ReadonlySet<string> = new Set([
  'video',
  'pdf',
  'html',
  'moodle_activity',
  'quiz',
  'assessment',
  'stamp',
])
export const isKeepsake = (step: WelcomeStep): boolean => KEEPSAKE_TYPES.has(step.type)

// The steps in the bag, in flow order: the keepsakes the student saved or has already done.
// `done` is what Moodle reports; it is only read here, never written. `passed` is the backend's
// word on the final exam: a submitted exam is done either way. Null when there is no word (an
// older backend, a preview): then done is all there is to go by.
export const bagSteps = (
  steps: readonly WelcomeStep[],
  saved: ReadonlySet<string>,
  done: ReadonlySet<string>,
  passed: boolean | null = null
): WelcomeStep[] =>
  steps.filter((step) => {
    if (step.type === 'assessment') return passed ?? done.has(step.key)
    return isKeepsake(step) && (saved.has(step.key) || done.has(step.key))
  })

// The steps Moodle reports done at their current revision.
export const doneKeys = (
  steps: readonly WelcomeStep[],
  entries: readonly { stepKey: string; revision: number }[]
): ReadonlySet<string> =>
  new Set(
    steps
      .filter((step) =>
        entries.some((entry) => entry.stepKey === step.key && entry.revision >= step.revision)
      )
      .map((step) => step.key)
  )
