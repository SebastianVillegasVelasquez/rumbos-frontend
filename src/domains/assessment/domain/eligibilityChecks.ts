import type { ClosingStatus } from './closingStatus.ts'

// When the closing's eligibility is read again (contract C6). The backend derives it from Moodle
// on every read, so the app only has to ask at the right moments; there is no event bus and no
// single event is ever the only way to learn it.
//
//   entry               the query that mounts with the journey (use-closing-status)
//   activity closed     one fresh read now, then a short bounded retry (below)
//   tab visible again   one read, after a debounce, only if the tab was hidden for a while
//   host state          the status query is invalidated by the app (cheap, never fresh)
//
// Never a loop: the retry has a fixed number of attempts and stops by itself.

// Moodle can take a moment to register a completion after the activity closes (the activity's
// own completion cron, a SCORM commit that lands late). Four reads over 14 s: now, then after
// 2 s, 6 s and 14 s. Most lags are a second or two, which the first retry covers; the last one
// is long enough for a slow server and short enough that a student who really has more to do
// is not polled for long. Bounded on purpose: past it the next trigger takes over.
export const ACTIVITY_RETRY_DELAYS_MS = [0, 2_000, 4_000, 8_000] as const

// A tab hidden for less than this is a glance away (a notification, a quick switch), not
// "a while": the data is as fresh as it was.
export const MIN_HIDDEN_MS = 30_000
// Tab switches can fire several visibility events in a row.
export const VISIBILITY_DEBOUNCE_MS = 400

export interface EligibilityChecksDeps {
  // The read. `fresh` asks the backend to skip its cache: only after an activity closes.
  fetchStatus: (fresh: boolean) => Promise<ClosingStatus>
  // Hand a result to whoever shows it. Only ever called with the newest answer.
  apply: (status: ClosingStatus) => void
  // The count the student had left before the last read, to tell that a completion registered.
  remaining: () => number | null
  now: () => number
  schedule: (run: () => void, delayMs: number) => () => void
  // A failed read: no prompt, no text for the student, the next trigger tries again.
  onError?: (error: unknown) => void
}

export interface EligibilityChecks {
  activityClosed: () => void
  // The host sent a fresh state: one plain read, in the same sequence as the others.
  hostStateReceived: () => void
  visibilityChanged: (visible: boolean) => void
  // The component went away: no timer fires and no in-flight answer is applied.
  dispose: () => void
}

// A state that more reads will not change soon. `content_incomplete` is the one that can still
// be a lag, so only it keeps the retry going.
const settled = (status: ClosingStatus, before: number | null): boolean => {
  const eligibility = status.eligibility
  if (!eligibility) return true
  if (eligibility.state !== 'content_incomplete') return true
  return before !== null && eligibility.remainingCount < before
}

export const createEligibilityChecks = (
  deps: EligibilityChecksDeps,
  retryDelays: readonly number[] = ACTIVITY_RETRY_DELAYS_MS,
  minHiddenMs = MIN_HIDDEN_MS,
  debounceMs = VISIBILITY_DEBOUNCE_MS
): EligibilityChecks => {
  let disposed = false
  // Every read takes a number; an answer older than one already applied is dropped, so a slow
  // read cannot put an earlier state back over a newer one.
  let issued = 0
  let applied = 0
  let cancelRetry: (() => void) | null = null
  // The retry window now running; an older one that is still waiting for its answer stops.
  let generation = 0
  let cancelDebounce: (() => void) | null = null
  let hiddenAt: number | null = null

  const read = async (fresh: boolean): Promise<ClosingStatus | null> => {
    const seq = ++issued
    try {
      const status = await deps.fetchStatus(fresh)
      if (disposed || seq < applied) return null
      applied = seq
      deps.apply(status)
      return status
    } catch (error) {
      if (!disposed) deps.onError?.(error)
      return null
    }
  }

  const activityClosed = () => {
    if (disposed) return
    // A new close restarts the window; the one before is not needed any more.
    cancelRetry?.()
    const mine = ++generation
    const before = deps.remaining()
    let attempt = 0
    const next = () => {
      cancelRetry = null
      if (disposed || mine !== generation) return
      void read(true).then((status) => {
        if (disposed || mine !== generation) return
        if (status && settled(status, before)) return
        attempt++
        if (attempt >= retryDelays.length) return
        cancelRetry = deps.schedule(next, retryDelays[attempt])
      })
    }
    cancelRetry = deps.schedule(next, retryDelays[0] ?? 0)
  }

  const visibilityChanged = (visible: boolean) => {
    if (disposed) return
    if (!visible) {
      hiddenAt ??= deps.now()
      cancelDebounce?.()
      cancelDebounce = null
      return
    }
    const away = hiddenAt === null ? 0 : deps.now() - hiddenAt
    hiddenAt = null
    if (away < minHiddenMs) return
    cancelDebounce?.()
    cancelDebounce = deps.schedule(() => {
      cancelDebounce = null
      void read(false)
    }, debounceMs)
  }

  return {
    activityClosed,
    hostStateReceived: () => {
      if (!disposed) void read(false)
    },
    visibilityChanged,
    dispose: () => {
      disposed = true
      cancelRetry?.()
      cancelDebounce?.()
      cancelRetry = null
      cancelDebounce = null
    },
  }
}
