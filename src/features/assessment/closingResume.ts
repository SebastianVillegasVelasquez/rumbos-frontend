import type { WelcomeStep } from '../course-map/data/types.ts'
import { isCertificateStep } from '../welcome/flow/certificate.ts'
import { isComplete, toStepInfo, type ProgressEntry } from '../welcome/flow/flowReducer.ts'
import { isFinalStep, stageOf } from './closingJourney.ts'
import type { ClosingStatus } from './closingStatus.ts'
import type { JourneyScreen } from './journeyScreens.ts'

// Where a student is on the way to the closing, worked out again on every load. Students have no
// button into the closing flow, so this is their only way in. Two sources, both the server's: the
// backend's closing status (the journey) and the flow progress Moodle keeps for the closing steps.
// The one thing Moodle and the backend do not keep is whether a congratulations screen was
// dismissed before any closing step was done: the caller says so (`seen`).

export type ClosingFlowState =
  // No step is left for this student: there is no closing to open.
  | 'empty'
  // Moodle has not answered yet.
  | 'loading'
  | 'not_started'
  | 'in_progress'
  // Every step the student had to do is recorded.
  | 'finished'

export const closingFlowStateOf = (
  steps: readonly WelcomeStep[],
  entries: readonly ProgressEntry[] | null,
  certificates: ReadonlySet<number> = new Set()
): ClosingFlowState => {
  // Known without Moodle: there is nothing it could have recorded.
  if (steps.length === 0) return 'empty'
  if (entries === null) return 'loading'
  // The host's list also carries the welcome flow's steps: only the closing's count.
  const mine = entries.filter((entry) => steps.some((step) => step.key === entry.stepKey))
  if (mine.length === 0) return 'not_started'
  const infos = steps.map((step) => toStepInfo(step, certificates))
  return isComplete(infos, mine) ? 'finished' : 'in_progress'
}

export type ClosingPlace =
  // The map in normal mode: nothing about the closing is shown.
  | { kind: 'none' }
  | { kind: 'screen'; screen: JourneyScreen }
  // The check-in was not passed and content is left: the map, with what to do next.
  | { kind: 'route' }
  // "Continuar al cierre": the student presses it, and the flow never opens over the map by
  // itself. It stays for as long as the closing is incomplete.
  | { kind: 'card' }

const NOTHING: ClosingPlace = { kind: 'none' }

// Moodle has a step of this student's closing still to do.
const isPending = (flow: ClosingFlowState) => flow === 'not_started' || flow === 'in_progress'

// In observe mode the server does not check the content: it can report the final as required
// and available before the student has done anything. Then this app waits for it.
export const contentUnchecked = (status: ClosingStatus | null | undefined): boolean =>
  status?.outcome?.scormGate.reason === 'not_checked'

// Whether every required visible bubble is complete, from the counts of the map's progress
// (progressCounts, student view: content, hidden, missing and untracked bubbles do not count).
// Null while the plugin's progress is not known: nothing is offered on a guess.
export const requiredContentDone = (
  counts: { total: number; completed: number },
  known: boolean
): boolean | null => (known ? counts.completed >= counts.total : null)

// Where the backend's derived eligibility (contract C6) puts the student, or null when it does
// not say (an older backend, an unknown state) and the journey below decides as before. It is
// recomputed from Moodle on every read, so it also covers a student who finished the content
// before the closing existed. The card is idempotent: shown on every load while the closing is
// incomplete, also when the backend says `finished` and Moodle still has a step to do (or the
// final is still asked of the student).
const derivedPlace = (
  status: ClosingStatus | null | undefined,
  flow: ClosingFlowState,
  screen: (name: JourneyScreen) => ClosingPlace,
  seen: (screen: JourneyScreen) => boolean
): ClosingPlace | null => {
  const eligibility = status?.eligibility
  if (!eligibility) return null
  const stage = stageOf(status)
  switch (eligibility.state) {
    case 'exhausted':
      return screen('exhausted')
    case 'finished':
      if (stage === 'final_passed' && !seen('congrats_final')) return screen('congrats_final')
      if (!isPending(flow) && !(stage === 'final_ready' && flow === 'finished')) return NOTHING
      if (stage === 'passed_checkin' && !seen('congrats_checkin')) return screen('congrats_checkin')
      return { kind: 'card' }
    case 'not_configured':
      return NOTHING
    case 'content_incomplete':
      // A final already passed with the closing left to finish keeps its card.
      if (stage === 'final_passed' && isPending(flow))
        return seen('congrats_final') ? { kind: 'card' } : screen('congrats_final')
      // The route after a failed check-in is the one thing the map still shows.
      return status?.outcome?.checkin?.status === 'not_passed' ? { kind: 'route' } : NOTHING
    case 'eligible':
    case 'in_progress':
      // Nothing left for this student to do in the flow (a passed check-in on a closing that
      // held only the final): the congratulations are the end, as before.
      if (flow === 'empty') return stage === 'passed_checkin' ? screen('congrats_checkin') : NOTHING
      if (flow === 'loading') return NOTHING
      // A passed check-in is congratulated first; the card follows once that was read.
      if (stage === 'passed_checkin' && !seen('congrats_checkin')) return screen('congrats_checkin')
      return { kind: 'card' }
  }
}

export const closingPlaceOf = ({
  status,
  flow,
  seen,
  dismissed = seen,
  contentDone = null,
}: {
  status: ClosingStatus | null | undefined
  flow: ClosingFlowState
  // A screen already read, in this visit or an earlier one.
  seen: (screen: JourneyScreen) => boolean
  // A screen read in this visit.
  dismissed?: (screen: JourneyScreen) => boolean
  // Used only where the server does not check the content (see requiredContentDone).
  contentDone?: boolean | null
}): ClosingPlace => {
  const screen = (name: JourneyScreen): ClosingPlace =>
    seen(name) ? NOTHING : { kind: 'screen', screen: name }
  const derived = derivedPlace(status, flow, screen, seen)
  if (derived) return derived
  switch (stageOf(status)) {
    case 'exhausted':
      return screen('exhausted')
    case 'final_passed':
      // The congratulations once, then the card while a step is left (the certificate).
      if (!seen('congrats_final')) return screen('congrats_final')
      return isPending(flow) ? { kind: 'card' } : NOTHING
    case 'passed_checkin':
      // `available` is about starting the final exam, which this student does not take.
      // A closing that held only the final ends with the congratulations: no card, no flow.
      if (flow === 'empty') return screen('congrats_checkin')
      if (flow === 'loading' || flow === 'finished') return NOTHING
      if (flow === 'in_progress') return { kind: 'card' }
      // In observe mode, until the closing has started its congratulations come back on every
      // visit; once read in this one, the card stands for them.
      if (contentUnchecked(status))
        return dismissed('congrats_checkin')
          ? { kind: 'card' }
          : { kind: 'screen', screen: 'congrats_checkin' }
      // Moodle has nothing yet: the congratulations first, the card once they were read.
      return seen('congrats_checkin') ? { kind: 'card' } : screen('congrats_checkin')
    case 'final_ready':
      if (!status?.available || flow === 'loading') return NOTHING
      if (contentUnchecked(status)) {
        const checkin = status.outcome?.checkin
        // The check-in first, where the map has one.
        if (checkin?.status === 'not_taken' || contentDone === null) return NOTHING
        // Then the content. The server never says "locked" here, so the route after a failed
        // check-in is this app's to show.
        if (!contentDone) return checkin?.status === 'not_passed' ? { kind: 'route' } : NOTHING
      }
      // Also with `finished`: "Terminar" on the final opens after any submitted attempt, so
      // Moodle can have every step as done while the backend still asks for the final. A failed
      // attempt closes the flow at most; it never reaches the certificate (closingStepsFor).
      return { kind: 'card' }
    case 'final_locked': {
      // Only when content is what stands in the way: any other lock is nothing the map solves.
      const outcome = status?.outcome
      return outcome?.checkin?.status === 'not_passed' &&
        outcome.final.reason === 'scorm_incomplete'
        ? { kind: 'route' }
        : NOTHING
    }
    default:
      return NOTHING
  }
}

// The entries the flow opens with. When Moodle has the whole flow as done but the backend still
// asks for the final exam, the final step's record is left out, so the flow opens on it.
export const entriesToOpenWith = (
  status: ClosingStatus | null | undefined,
  steps: readonly WelcomeStep[],
  entries: readonly ProgressEntry[],
  certificates: ReadonlySet<number> = new Set()
): ProgressEntry[] => {
  if (
    stageOf(status) !== 'final_ready' ||
    closingFlowStateOf(steps, entries, certificates) !== 'finished'
  )
    return [...entries]
  return entries.filter(
    (entry) => !steps.some((step) => step.key === entry.stepKey && isFinalStep(step))
  )
}

// What is done once the player closes: what was known plus what it reports, keeping the newest
// revision. A flow with no mandatory step also gets the presence mark of its last step, as the
// host does (see newCompletions), so it does not read as unfinished and open again.
export const entriesAfterFinish = (
  steps: readonly WelcomeStep[],
  known: readonly ProgressEntry[],
  done: readonly ProgressEntry[],
  certificates: ReadonlySet<number> = new Set()
): ProgressEntry[] => {
  const byKey = new Map<string, ProgressEntry>()
  const last = steps[steps.length - 1]
  const mark: ProgressEntry[] =
    last && !steps.some((step) => step.mandatory || isCertificateStep(step, certificates))
      ? [{ stepKey: last.key, revision: last.revision, method: 'completed' }]
      : []
  for (const entry of [...known, ...mark, ...done]) {
    const previous = byKey.get(entry.stepKey)
    if (!previous || entry.revision >= previous.revision) byKey.set(entry.stepKey, entry)
  }
  return [...byKey.values()]
}
