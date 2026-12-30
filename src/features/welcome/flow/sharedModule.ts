import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import type { CourseState } from '../../embed/protocol.ts'
import type { NewCompletion, ProgressEntry } from '../../../domains/flow/index.ts'

// The shared first module ("Unidad 0 · Pilares transversales"): one SCORM uploaded to every
// course of the Academia and done once per student. Moodle is the only word on whether it was
// done: `completion` for this course's copy and `completedElsewhere` (contract v5.17) for the
// others. Pure rules, no React and no host.

export type SharedModuleStatus =
  | 'done'
  | 'pending'
  // The package reported a failed result: it can be done again.
  | 'failed'
  // From here on nothing can confirm it, so the step does not hold the student.
  | 'untracked'
  | 'restricted'
  | 'missing'

export const sharedModuleStatus = (state: CourseState | null, cmid: number): SharedModuleStatus => {
  const activity = state?.activities.find((item) => item.cmid === cmid)
  if (!activity) return 'missing'
  if (activity.completion === 'complete' || activity.completedElsewhere === true) return 'done'
  if (activity.availability === 'hidden') return 'missing'
  if (activity.availability === 'restricted') return 'restricted'
  if (activity.completion === 'none') return 'untracked'
  return activity.completion === 'failed' ? 'failed' : 'pending'
}

export const holdsStudent = (status: SharedModuleStatus): boolean =>
  status === 'pending' || status === 'failed'

export interface SettledFlow {
  steps: WelcomeStep[]
  entries: ProgressEntry[]
  // What Moodle already knows and this map's progress does not say yet.
  credited: NewCompletion[]
}

// Applied once, when the flow is about to open: a module done in another course leaves the flow,
// and one done here (from the course page, say) counts as done. Both are recorded, so the answer
// survives the other course being deleted. One the student cannot open now leaves the flow too,
// without a record, so it is asked for on the first visit where it can be opened.
export const settleSharedModules = (
  steps: readonly WelcomeStep[],
  entries: readonly ProgressEntry[],
  state: CourseState | null
): SettledFlow => {
  const settled: SettledFlow = { steps: [], entries: [...entries], credited: [] }
  for (const step of steps) {
    const status = step.type === 'shared_module' ? sharedModuleStatus(state, step.cmid) : null
    if (step.type !== 'shared_module' || status !== 'done') {
      const closed = state !== null && (status === 'missing' || status === 'restricted')
      if (!closed) settled.steps.push(step)
      continue
    }
    const here = state?.activities.find((item) => item.cmid === step.cmid)
    if (here?.completion === 'complete') settled.steps.push(step)
    const known = entries.some(
      (entry) => entry.stepKey === step.key && entry.revision >= step.revision
    )
    if (known) continue
    const credit = { stepKey: step.key, revision: step.revision, method: 'completed' as const }
    settled.entries.push(credit)
    settled.credited.push(credit)
  }
  return settled
}
