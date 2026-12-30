import type { WelcomeStep } from '../../../shared/model/welcome.ts'

// The closing suitcase: what a student chose to keep from the closing flow. The backend stores
// the choice and only for keepsake steps. It says nothing about passing or finishing a step: those stay the exam
// attempts' and Moodle's word, and nothing here is worked out from the bag.

// The step types the backend accepts into the bag (the same four).
const KEEPSAKE_TYPES: ReadonlySet<string> = new Set(['video', 'pdf', 'html', 'moodle_activity'])
export const isKeepsake = (step: WelcomeStep): boolean => KEEPSAKE_TYPES.has(step.type)

// The steps in the bag, in flow order: the keepsakes the student saved or has already done.
// `done` is what Moodle reports; it is only read here, never written.
export const bagSteps = (
  steps: readonly WelcomeStep[],
  saved: ReadonlySet<string>,
  done: ReadonlySet<string>
): WelcomeStep[] =>
  steps.filter((step) => isKeepsake(step) && (saved.has(step.key) || done.has(step.key)))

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
