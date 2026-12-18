import { ContractError, Issues, isRecord, kindOf } from '../course-map/data/contract.ts'
import type { WelcomeStep } from '../course-map/data/types.ts'

// The closing suitcase: what a student chose to keep from the closing flow. The backend stores
// the choice (GET /trainer/closing/suitcase, PUT /trainer/closing/suitcase/{step_key}) and only
// for keepsake steps. It says nothing about passing or finishing a step: those stay the exam
// attempts' and Moodle's word, and nothing here is worked out from the bag.

export const SUITCASE_PATH = '/trainer/closing/suitcase'

// The step types the backend accepts into the bag (the same four).
const KEEPSAKE_TYPES: ReadonlySet<string> = new Set(['video', 'pdf', 'html', 'moodle_activity'])
export const isKeepsake = (step: WelcomeStep): boolean => KEEPSAKE_TYPES.has(step.type)

export const parseSuitcase = (value: unknown, endpoint = `GET ${SUITCASE_PATH}`): string[] => {
  if (!isRecord(value))
    throw new ContractError(endpoint, [`body: expected an object, got ${kindOf(value)}`])
  const issues = new Issues()
  const keys: string[] = []
  issues.array('items', value.items, (path, item) => {
    if (!isRecord(item)) return issues.add(path, 'an object', item)
    issues.string(`${path}.step_key`, item.step_key)
    issues.string(`${path}.kept_at`, item.kept_at)
    if (typeof item.step_key === 'string') keys.push(item.step_key)
  })
  issues.settle(endpoint)
  return keys
}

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
