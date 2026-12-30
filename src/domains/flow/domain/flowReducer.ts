import type { WelcomeStep, WelcomeStepType } from '../../../shared/model/welcome.ts'
import type { FlowMethod, FlowProgressItem, QuizResult } from '../../embed/index.ts'

// What the flow needs of a progress record: the host also sends when it was
// completed, a local flag does not.
export type ProgressEntry = Omit<FlowProgressItem, 'completedAt'>
import { isCertificateStep } from './certificate.ts'
import { outcomeOfResult } from './quizOutcome.ts'

// The state machine of the welcome flow: which step is shown, what each step
// needs before "Continuar" enables, what counts as done. Pure (no React, no DOM,
// no clock, no host): the player feeds it events and reads the gate; persistence
// reads the completions it returns. This is what keeps gating apart from
// rendering.
//
// Modes: `normal` records completions; `review` (a finished flow reopened) has
// every step unlocked and records nothing; `preview` (the editor trying the flow)
// behaves like normal but the player never persists it.

export type FlowMode = 'normal' | 'review' | 'preview'

export interface FlowStepInfo {
  key: string
  type: WelcomeStepType
  mandatory: boolean
  revision: number
  // html and pdf: visible seconds required and whether an acknowledgement is.
  minSeconds: number
  needsAck: boolean
  // A certificate activity: it counts towards the flow even when it is not mandatory.
  certificate?: boolean
}

// What has to be recorded for the flow to read as done.
const counts = (step: FlowStepInfo): boolean => step.mandatory || step.certificate === true

export const toStepInfo = (
  step: WelcomeStep,
  certificates?: ReadonlySet<number>
): FlowStepInfo => ({
  key: step.key,
  type: step.type,
  mandatory: step.mandatory,
  revision: step.revision,
  minSeconds: step.type === 'html' || step.type === 'pdf' ? step.minSeconds : 0,
  // A route is "acknowledged" by walking it to the end.
  needsAck:
    step.type === 'route' || ((step.type === 'html' || step.type === 'pdf') && step.ack !== null),
  ...(certificates && isCertificateStep(step, certificates) && { certificate: true }),
})

// Why a quiz step does not block. `unlinked`: the editor has not chosen a quiz;
// the rest come from the course state (restricted, hidden, missing) or from the
// host (not_found, unavailable, capability, or no answer at all).
export type QuizUnavailableReason =
  'unlinked' | 'restricted' | 'hidden' | 'missing' | 'not_found' | 'unavailable' | 'silent'

export type QuizGate =
  | { kind: 'pending' }
  | { kind: 'result'; result: QuizResult }
  | { kind: 'unavailable'; reason: QuizUnavailableReason }

export interface Completion {
  revision: number
  method: FlowMethod
}

export interface FlowState {
  mode: FlowMode
  steps: FlowStepInfo[]
  index: number
  // The furthest step the viewer may move to (dots ahead of it are not clickable).
  furthest: number
  // Completed steps, at the revision recorded. A step whose revision is raised
  // no longer counts (see isDone).
  done: Record<string, Completion>
  // Visible seconds counted per step.
  seconds: Record<string, number>
  acked: Record<string, boolean>
  quiz: Record<string, QuizGate>
  // Quiz steps the viewer chose to leave without a confirmed result ("Continuar de
  // todos modos"): they record `fallback`.
  quizEscaped: Record<string, boolean>
  // The native check-in: `done` when the attempt was submitted or expired, `fallback`
  // when the viewer went on without it ("Continuar de todos modos").
  assessment: Record<string, 'done' | 'fallback'>
  // Moodle-activity steps whose activity the viewer opened and closed again (the host said so).
  activitySeen: Record<string, boolean>
  // Activity steps the viewer left without having seen the activity ("Continuar de todos
  // modos"): they record `fallback`.
  activityEscaped: Record<string, boolean>
  // The viewer holds the editing role: a quiz step never blocks them (they are
  // usually not students, so Moodle has no attempt of theirs to find).
  editor: boolean
  // "Simular recorrido": the exam step waits for a simulated result, editor or not, so the
  // journey cannot be walked past its exams.
  holdsExam: boolean
  // Steps whose content cannot be served (a document that is gone): they do not
  // block and record `unavailable`.
  unavailable: Record<string, boolean>
  // The viewer went past the last step (or closed a review): the flow is over.
  finished: boolean
  // It ended by walking past the last step, not by closing a review or a preview.
  arrived: boolean
}

export const isDone = (state: FlowState, step: FlowStepInfo): boolean => {
  const entry = state.done[step.key]
  return entry !== undefined && entry.revision >= step.revision
}

// Steps that count and are not done at their current revision.
const firstPending = (steps: FlowStepInfo[], done: FlowState['done']): number => {
  const index = steps.findIndex(
    (step) => counts(step) && !((done[step.key]?.revision ?? -1) >= step.revision)
  )
  return index
}

export const doneFromProgress = (items: readonly ProgressEntry[]): FlowState['done'] => {
  const done: FlowState['done'] = {}
  for (const item of items) {
    const previous = done[item.stepKey]
    if (!previous || item.revision >= previous.revision)
      done[item.stepKey] = { revision: item.revision, method: item.method }
  }
  return done
}

// Every step that counts is done at its current revision. A flow with none has no such
// record; see the presence mark in newCompletions.
export const isFlowComplete = (steps: FlowStepInfo[], done: FlowState['done']): boolean =>
  steps.some(counts) && firstPending(steps, done) === -1

export const createFlowState = (
  steps: FlowStepInfo[],
  items: readonly ProgressEntry[],
  mode: FlowMode,
  editor = false,
  holdsExam = false
): FlowState => {
  const done = mode === 'normal' ? doneFromProgress(items) : {}
  // Resume at the first step that counts and is not done at its current revision; when
  // everything is done (a review) start at the beginning.
  const pending = mode === 'review' ? -1 : firstPending(steps, done)
  // A first visit starts at the top, so an optional opening step is not passed over.
  const started = steps.some((step) => done[step.key] !== undefined)
  const index = pending === -1 || !started ? 0 : pending
  return {
    mode,
    steps,
    index,
    furthest: mode === 'review' ? Math.max(0, steps.length - 1) : index,
    done,
    seconds: {},
    acked: {},
    quiz: {},
    quizEscaped: {},
    assessment: {},
    activitySeen: {},
    activityEscaped: {},
    editor,
    holdsExam,
    unavailable: {},
    finished: false,
    arrived: false,
  }
}

// ---- Gating -------------------------------------------------------------------

export type WaitingFor =
  'route' | 'time' | 'ack' | 'quiz' | 'assessment' | 'activity' | 'module' | 'time-and-ack'

export interface Gate {
  // The step's own condition is met (or it needs none).
  satisfied: boolean
  // How it completes when it does.
  method: FlowMethod
  waitingFor: WaitingFor | null
  secondsLeft: number
  // "Continuar" is enabled.
  canContinue: boolean
  // A non-mandatory step also offers "Saltar".
  canSkip: boolean
}

export const quizOf = (state: FlowState, key: string): QuizGate =>
  state.quiz[key] ?? { kind: 'pending' }

export const gateOf = (state: FlowState, index: number = state.index): Gate => {
  const step = state.steps[index]
  const done = isDone(state, step)
  let satisfied = true
  let method: FlowMethod = 'completed'
  let waitingFor: WaitingFor | null = null
  let secondsLeft = 0

  switch (step.type) {
    // A video never holds the viewer: it is watched if wanted, not waited for.
    case 'welcome':
    case 'video':
    case 'stamp':
      break
    case 'route':
      satisfied = state.acked[step.key] === true
      if (!satisfied) waitingFor = 'route'
      break
    case 'html':
    case 'pdf': {
      secondsLeft = Math.max(0, step.minSeconds - (state.seconds[step.key] ?? 0))
      const needsTime = secondsLeft > 0
      const needsAck = step.needsAck && !state.acked[step.key]
      satisfied = !needsTime && !needsAck
      waitingFor =
        needsTime && needsAck ? 'time-and-ack' : needsTime ? 'time' : needsAck ? 'ack' : null
      break
    }
    case 'assessment': {
      const outcome = state.assessment[step.key]
      satisfied = outcome !== undefined
      if (outcome === 'fallback') method = 'fallback'
      // Never a trap: the editing role is not blocked (they run it as a preview).
      if (!satisfied && state.editor && !state.holdsExam) {
        satisfied = true
        method = 'fallback'
      }
      if (!satisfied) waitingFor = 'assessment'
      break
    }
    case 'moodle_activity': {
      satisfied = state.activitySeen[step.key] === true
      // Never a trap: an editor (who may not see the activity as a student does) or a viewer
      // who took the exit goes on with a fallback.
      if (!satisfied && (state.editor || state.activityEscaped[step.key])) {
        satisfied = true
        method = 'fallback'
      }
      if (!satisfied) waitingFor = 'activity'
      break
    }
    case 'shared_module':
      // Done only by Moodle's word (`module-done`), which the check below reads. An editor is
      // usually not a student, so nothing of theirs would ever confirm it.
      satisfied = state.editor
      if (satisfied) method = 'fallback'
      else waitingFor = 'module'
      break
    case 'quiz': {
      const gate = quizOf(state, step.key)
      if (gate.kind === 'unavailable') {
        // Non-blocking, and recorded as such.
        method = 'unavailable'
      } else {
        const outcome =
          gate.kind === 'result' ? outcomeOfResult(gate.result) : { satisfied: false, method }
        satisfied = outcome.satisfied
        method = outcome.method
        // Never a trap: an editor, or a viewer who took the exit, goes on with a
        // fallback unless the result already confirms it.
        if (!satisfied && (state.editor || state.quizEscaped[step.key])) {
          satisfied = true
          method = 'fallback'
        }
        if (!satisfied) waitingFor = 'quiz'
      }
      break
    }
  }

  if (state.unavailable[step.key]) {
    satisfied = true
    method = 'unavailable'
    waitingFor = null
    secondsLeft = 0
  }
  // A step already completed (at its revision) stays open when it is revisited.
  if (done) {
    satisfied = true
    waitingFor = null
    secondsLeft = 0
  }
  const unlocked = state.mode === 'review'
  return {
    satisfied,
    method,
    waitingFor,
    secondsLeft,
    // A mandatory step needs its condition; an optional one always continues.
    canContinue: unlocked || satisfied || !step.mandatory,
    canSkip: step.mandatory === false && !unlocked,
  }
}

// ---- Events --------------------------------------------------------------------

export type FlowEvent =
  // One second of the current step being visible (the tab visible too).
  | { type: 'tick' }
  | { type: 'ack'; checked: boolean }
  | { type: 'quiz'; gate: QuizGate }
  // "Continuar de todos modos": leave the quiz step with a recorded fallback.
  | { type: 'quiz-escape' }
  // The exam (check-in or final) was submitted or expired, whatever the result, or the
  // viewer left it with the recorded fallback.
  | { type: 'assessment-done' }
  | { type: 'assessment-escape' }
  // The host showed the activity of the current step and the viewer closed it again.
  | { type: 'activity-seen' }
  // "Continuar de todos modos": leave the activity step with a recorded fallback.
  | { type: 'activity-escape' }
  // Moodle says the shared module of the current step is complete.
  | { type: 'module-done' }
  // The content of the current step cannot be served.
  | { type: 'unavailable' }
  | { type: 'next' }
  // "Saltar": leave an optional step without completing it.
  | { type: 'skip' }
  | { type: 'back' }
  | { type: 'goto'; index: number }
  // A preview going straight to a later step ("Ir a la evaluación" in a simulation).
  | { type: 'jump'; index: number }
  // Progress that arrives after the flow started (a late host answer): it can
  // only add completions, never undo one.
  | { type: 'progress'; items: readonly ProgressEntry[] }
  // The steps this viewer may see changed while the flow was open (the final just passed, so
  // the certificate after it is now part of it). The viewer stays on the step they were on.
  | { type: 'steps'; steps: FlowStepInfo[] }
  // A review, a preview or a finished flow closed: the player can unmount.
  | { type: 'close' }

const replaceRecord = <T>(record: Record<string, T>, key: string, value: T) => ({
  ...record,
  [key]: value,
})

export const flowReducer = (state: FlowState, event: FlowEvent): FlowState => {
  if (state.finished) return state
  const step = state.steps[state.index]
  switch (event.type) {
    case 'tick':
      return step.type === 'html' || step.type === 'pdf'
        ? {
            ...state,
            seconds: replaceRecord(state.seconds, step.key, (state.seconds[step.key] ?? 0) + 1),
          }
        : state
    case 'ack':
      return step.needsAck
        ? { ...state, acked: replaceRecord(state.acked, step.key, event.checked) }
        : state
    case 'quiz':
      return step.type === 'quiz'
        ? { ...state, quiz: replaceRecord(state.quiz, step.key, event.gate) }
        : state
    case 'quiz-escape': {
      if (step.type !== 'quiz' || state.mode === 'review') return state
      const escaped = { ...state, quizEscaped: replaceRecord(state.quizEscaped, step.key, true) }
      return flowReducer(escaped, { type: 'next' })
    }
    case 'activity-seen':
      return step.type === 'moodle_activity'
        ? { ...state, activitySeen: replaceRecord(state.activitySeen, step.key, true) }
        : state
    case 'activity-escape': {
      // A mandatory activity step has no way past it.
      if (step.type !== 'moodle_activity' || step.mandatory || state.mode === 'review') return state
      const escaped = {
        ...state,
        activityEscaped: replaceRecord(state.activityEscaped, step.key, true),
      }
      return flowReducer(escaped, { type: 'next' })
    }
    case 'module-done':
      if (step.type !== 'shared_module' || state.mode !== 'normal' || isDone(state, step))
        return state
      // Recorded now, not at "Continuar": it is a fact already.
      return {
        ...state,
        done: replaceRecord(state.done, step.key, {
          revision: step.revision,
          method: 'completed' as const,
        }),
      }
    case 'assessment-done': {
      if (step.type !== 'assessment' || state.mode === 'review') return state
      // Recorded now, not at "Continuar": the attempt is over, and closing the tab on
      // the result screen must not lose it.
      const done = isDone(state, step)
        ? state.done
        : replaceRecord(state.done, step.key, {
            revision: step.revision,
            method: 'completed' as const,
          })
      return { ...state, done, assessment: replaceRecord(state.assessment, step.key, 'done') }
    }
    case 'assessment-escape': {
      if (step.type !== 'assessment' || state.mode === 'review') return state
      const escaped = {
        ...state,
        assessment: replaceRecord(state.assessment, step.key, 'fallback' as const),
      }
      return flowReducer(escaped, { type: 'next' })
    }
    case 'unavailable':
      return { ...state, unavailable: replaceRecord(state.unavailable, step.key, true) }
    case 'next':
    case 'skip': {
      const gate = gateOf(state)
      if (event.type === 'next' && !gate.canContinue) return state
      if (event.type === 'skip' && !gate.canSkip) return state
      // Done only when the step's own condition was met; a skipped optional step
      // leaves no record. Review records nothing.
      // A shared module that could not be confirmed is asked for again on the next visit.
      const unconfirmed = step.type === 'shared_module' && gate.method === 'unavailable'
      const record =
        event.type === 'next' && gate.satisfied && !unconfirmed && state.mode !== 'review'
      const done =
        record && !isDone(state, step)
          ? replaceRecord(state.done, step.key, { revision: step.revision, method: gate.method })
          : state.done
      const last = state.index >= state.steps.length - 1
      if (last) return { ...state, done, finished: true, arrived: true }
      const index = state.index + 1
      return { ...state, done, index, furthest: Math.max(state.furthest, index) }
    }
    case 'back':
      return state.index > 0 ? { ...state, index: state.index - 1 } : state
    case 'goto':
      return event.index >= 0 && event.index <= state.furthest && event.index < state.steps.length
        ? { ...state, index: event.index }
        : state
    case 'jump':
      return state.mode === 'preview' && event.index >= 0 && event.index < state.steps.length
        ? { ...state, index: event.index, furthest: Math.max(state.furthest, event.index) }
        : state
    case 'progress': {
      if (state.mode !== 'normal') return state
      const incoming = doneFromProgress(event.items)
      const done = { ...state.done }
      for (const [key, value] of Object.entries(incoming))
        if (!done[key] || value.revision > done[key].revision) done[key] = value
      return { ...state, done }
    }
    case 'steps': {
      if (event.steps.length === 0) return state
      const last = event.steps.length - 1
      const found = event.steps.findIndex((item) => item.key === step.key)
      const index = found === -1 ? Math.min(state.index, last) : found
      return {
        ...state,
        steps: event.steps,
        index,
        furthest: Math.max(index, Math.min(state.furthest, last)),
      }
    }
    case 'close':
      return { ...state, finished: true }
  }
}

// What the transition made newly done: these are what gets sent to the host
// (flow-step-done). Only in normal mode, and only mandatory steps, plus the
// presence mark below. Review and preview never produce any.
export interface NewCompletion {
  stepKey: string
  revision: number
  method: FlowMethod
}

export const newCompletions = (previous: FlowState, next: FlowState): NewCompletion[] => {
  if (next.mode !== 'normal') return []
  const out: NewCompletion[] = []
  for (const step of next.steps) {
    const before = previous.done[step.key]
    const after = next.done[step.key]
    if (!after || (before && before.revision >= after.revision && before.method === after.method))
      continue
    // Optional steps are not reported, except a certificate.
    if (counts(step))
      out.push({ stepKey: step.key, revision: after.revision, method: after.method })
  }
  // A flow with no mandatory step would show on every visit: when it is
  // finished, its last step is reported once as a presence mark.
  if (!previous.finished && next.finished && !next.steps.some(counts)) {
    const last = next.steps[next.steps.length - 1]
    if (last) out.push({ stepKey: last.key, revision: last.revision, method: 'completed' })
  }
  return out
}

// What the host must remember about a finished flow: complete when every
// mandatory step is done, or (no mandatory step) the last step has its mark.
export const isComplete = (steps: FlowStepInfo[], items: readonly ProgressEntry[]): boolean => {
  const done = doneFromProgress(items)
  if (steps.some(counts)) return isFlowComplete(steps, done)
  const last = steps[steps.length - 1]
  return last !== undefined && (done[last.key]?.revision ?? -1) >= last.revision
}
