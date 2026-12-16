import { useHtmlTheme } from '../../theme/useHtmlTheme.ts'
import {
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
} from 'react'
import { CheckCircle2, Download, ExternalLink, Info, Loader2, Play } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import { API_BASE_URL } from '../../course-map/data/client.ts'
import { resolveImageUrl } from '../../course-map/data/assets.ts'
import type {
  WelcomeDocument,
  WelcomeHtmlStep,
  WelcomePdfStep,
  WelcomeQuizStep,
  WelcomeVideoStep,
} from '../../course-map/data/types.ts'
import { VideoFrame } from '../../content/VideoFrame.tsx'
import { useEmbed } from '../../embed/EmbedContext.ts'
import {
  getHostQuizReceivedCount,
  getHostQuizView,
  subscribeHostFlow,
} from '../../embed/hostFlow.ts'
import { isHostOverlayOpen, subscribeHostOverlay } from '../../embed/hostOverlay.ts'
import { subscribeHostStateReceived, useHostState } from '../../embed/hostState.ts'
import {
  playerOrigin,
  playerUrl,
  playbackOf,
  secondsOf,
  subscribeMessages,
  TIME_SUBSCRIPTION,
} from '../videoPlayer.ts'
import { quizOf, type FlowEvent, type FlowState } from './flowReducer.ts'
import { FlowStatus } from './FlowStatus.tsx'
import { assetsOrigin, htmlStepFrameAttributes } from './htmlStepDocument.ts'
import { CHECK_TIMEOUT_MS, checkinReducer, createCheckin, escapeDueAt } from './quizCheckin.ts'
import { classifyQuiz } from './quizOutcome.ts'
import { quizStepView } from './quizStepView.ts'
import { PreviewActivity } from './PreviewActivity.tsx'
import { createQuizWatcher, gateFromView, quizAvailability } from './quizWatcher.ts'

const text = es.flow

interface StepContext {
  state: FlowState
  dispatch: Dispatch<FlowEvent>
}

// ---- welcome ---------------------------------------------------------------------

export const StepWelcome = ({ message, extra }: { message: string | null; extra?: ReactNode }) => (
  <div className="flow-pad mx-auto flex w-full max-w-xl flex-col items-center gap-6 text-center">
    {/* Never a bare screen: the editor message, else a neutral line. */}
    <p className="flow-prose whitespace-pre-line">{message?.trim() || text.stage.defaultMessage}</p>
    {extra}
  </div>
)

// ---- video -----------------------------------------------------------------------

export const StepVideo = ({
  step,
  onStart,
  onHold,
}: {
  step: WelcomeVideoStep
  // The click that starts the video is the first gesture of the viewer: the music
  // may start with it. Held while the video is heard.
  onStart: () => void
  onHold: (held: boolean) => void
}) => {
  // The video never gates the step: this only tells whether the viewer pressed play.
  const [started, setStarted] = useState(false)
  // The furthest second reached: a word stays on offer from then until taken.
  const [reached, setReached] = useState(-1)
  const [taken, setTaken] = useState<number[]>([])
  const words = step.words ?? []
  const frameRef = useRef<HTMLIFrameElement>(null)
  // Nothing of the provider loads before the click.
  const src = started ? playerUrl(step.video.provider, step.video.videoId) : null

  // Strict origin and source: only the player frame we created counts. The player's
  // messages only tell the music when to go quiet and when to come back.
  useEffect(() => {
    if (!started) return
    const origin = playerOrigin(step.video.provider)
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return
      if (event.source === null || event.source !== frameRef.current?.contentWindow) return
      const at = secondsOf(step.video.provider, event.data)
      if (at !== null) setReached((current) => Math.max(current, Math.floor(at)))
      const playback = playbackOf(step.video.provider, event.data)
      if (playback === 'playing') onHold(true)
      else if (playback === 'paused' || playback === 'ended') onHold(false)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [started, step.video.provider, onHold])

  // Leaving the step lets the music go back.
  useEffect(() => () => onHold(false), [onHold])

  if (!started || !src) {
    return (
      <div className="flow-pad flex flex-col items-center gap-3">
        {/* The poster has the size the player will have, so nothing jumps on play.
            Nothing of the provider loads before the click: it is a dark frame
            (no thumbnail request) with a large play button. */}
        <button
          type="button"
          className="video-panel flow-poster"
          onClick={() => {
            onStart()
            onHold(true)
            setStarted(true)
          }}
        >
          <span className="flex flex-col items-center gap-3">
            <span aria-hidden className="flow-poster-play">
              <Play size={36} strokeWidth={3} fill="currentColor" />
            </span>
            <span className="text-base font-extrabold">{text.video.play}</span>
          </span>
        </button>
        <p className="text-center text-sm text-ink-soft">{text.video.captions}</p>
      </div>
    )
  }
  return (
    <div className="flow-pad flex flex-col items-center gap-3">
      <VideoFrame
        src={src}
        title={text.video.frameTitle}
        frameRef={frameRef}
        frameClassName="video-panel flow-video-box"
        onLoad={() => {
          const messages = subscribeMessages(step.video.provider)
          if (words.length > 0 && step.video.provider === 'vimeo') messages.push(TIME_SUBSCRIPTION)
          for (const message of messages)
            frameRef.current?.contentWindow?.postMessage(message, playerOrigin(step.video.provider))
        }}
      />
      {words.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">{text.words.hint(taken.length, words.length)}</p>
          <ul className="flex flex-wrap justify-center gap-2" aria-live="polite">
            {words.map((word, i) =>
              word.atSeconds > reached ? null : (
                <li key={i}>
                  <Button
                    variant="surface"
                    dense
                    aria-pressed={taken.includes(i)}
                    onClick={() => setTaken((list) => (list.includes(i) ? list : [...list, i]))}
                  >
                    {taken.includes(i) ? '✓ ' : ''}
                    {word.text}
                  </Button>
                </li>
              )
            )}
          </ul>
        </>
      )}
    </div>
  )
}

// ---- html ------------------------------------------------------------------------

export const AckCheckbox = ({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) => {
  const id = useId()
  return (
    <div className="border-soft flex items-start gap-3 rounded-md bg-surface p-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-6 w-6 shrink-0 accent-primary"
      />
      <label htmlFor={id} className="min-w-0 text-base font-semibold break-words text-ink">
        {label}
      </label>
    </div>
  )
}

export const StepHtml = ({ step, state, dispatch }: StepContext & { step: WelcomeHtmlStep }) => {
  const theme = useHtmlTheme()
  const attributes = htmlStepFrameAttributes({
    theme,
    html: step.html,
    css: step.css,
    origin: assetsOrigin(API_BASE_URL, window.location.origin),
  })
  return (
    <div className="flex flex-col gap-4 pt-4">
      <iframe
        title={text.html.frameTitle(step.title)}
        sandbox={attributes.sandbox}
        srcDoc={attributes.srcDoc}
        referrerPolicy={attributes.referrerPolicy}
        // Not in React's types yet: where supported the browser enforces the policy
        // on the frame itself, before it parses the document.
        {...({ csp: attributes.csp } as object)}
        // Focusable, so the keyboard can scroll its content.
        tabIndex={0}
        className="flow-frame"
      />
      {step.ack && (
        <div className="px-[var(--flow-pad)] pb-[var(--flow-pad)]">
          <AckCheckbox
            label={step.ack.label}
            checked={state.acked[step.key] === true}
            onChange={(checked) => dispatch({ type: 'ack', checked })}
          />
        </div>
      )}
    </div>
  )
}

// ---- pdf -------------------------------------------------------------------------

// Embedded viewers often show only the first page on touch devices (iOS), and
// some browsers have none: lead with the buttons there.
const inlinePdfSupported = (): boolean =>
  typeof navigator !== 'undefined' &&
  (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled === true &&
  !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)

export const StepPdf = ({
  step,
  document: doc,
  state,
  dispatch,
}: StepContext & { step: WelcomePdfStep; document: WelcomeDocument | null }) => {
  const available = doc !== null && doc.available
  useEffect(() => {
    if (!available) dispatch({ type: 'unavailable' })
  }, [available, dispatch])

  if (!doc || !available) {
    return (
      <p role="status" className="flow-pad text-base font-semibold">
        {text.pdf.unavailable}
      </p>
    )
  }
  const url = resolveImageUrl(doc.url)
  const inline = inlinePdfSupported()
  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="px-[var(--flow-pad)] text-sm font-semibold text-ink-soft">
        {doc.title} · {text.pdf.pages(doc.pageCount)}
      </p>
      <div className="flex flex-wrap items-center gap-3 px-[var(--flow-pad)]">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border-strong bg-accent px-4 text-sm font-bold text-on-accent"
        >
          <ExternalLink size={16} aria-hidden />
          {text.pdf.open}
        </a>
        <a
          href={url}
          download
          className="border-soft inline-flex min-h-[44px] items-center gap-2 rounded-md bg-surface px-4 text-sm font-bold text-ink"
        >
          <Download size={16} aria-hidden />
          {text.pdf.download}
        </a>
      </div>
      {inline ? (
        <iframe
          title={text.pdf.viewerTitle(doc.title)}
          src={url}
          referrerPolicy="no-referrer"
          className="flow-frame"
        />
      ) : (
        <p className="px-[var(--flow-pad)] text-sm text-ink-soft">{text.pdf.touchHint}</p>
      )}
      {step.ack && (
        <div className="px-[var(--flow-pad)] pb-[var(--flow-pad)]">
          <AckCheckbox
            label={step.ack.label}
            checked={state.acked[step.key] === true}
            onChange={(checked) => dispatch({ type: 'ack', checked })}
          />
        </div>
      )}
    </div>
  )
}

// ---- quiz ------------------------------------------------------------------------

const clock = () => Date.now()
const timers = (run: () => void, delayMs: number) => {
  const id = window.setTimeout(run, delayMs)
  return () => window.clearTimeout(id)
}

// How often the "hace ..." of the last check is refreshed while the step is open.
const AGE_REFRESH_MS = 15_000

export const StepQuiz = (props: StepContext & { step: WelcomeQuizStep }) =>
  props.state.mode === 'preview' ? (
    <PreviewStepQuiz step={props.step} />
  ) : (
    <LiveStepQuiz {...props} />
  )

// No result is asked for and nothing is watched: a preview only says what the step is.
const PreviewStepQuiz = ({ step }: { step: WelcomeQuizStep }) => {
  const embed = useEmbed()
  const cmid = step.cmid
  return (
    <div className="flow-pad space-y-4">
      {step.intro && <p className="flow-prose whitespace-pre-line">{step.intro}</p>}
      <PreviewActivity
        title={step.title}
        onOpenForReal={embed && cmid !== null ? () => embed.openActivity(cmid) : undefined}
      />
    </div>
  )
}

const LiveStepQuiz = ({ step, state, dispatch }: StepContext & { step: WelcomeQuizStep }) => {
  const embed = useEmbed()
  const hostState = useHostState()
  const cmid = step.cmid
  const availability = quizAvailability(embed ? hostState : null, cmid)
  const view = useSyncExternalStore(subscribeHostFlow, () =>
    cmid === null ? null : getHostQuizView(cmid)
  )
  const requestQuizResult = embed?.requestQuizResult
  const [checkin, dispatchCheckin] = useReducer(checkinReducer, undefined, () =>
    createCheckin(clock())
  )

  // Not there for this user: the step does not block and records `unavailable`.
  useEffect(() => {
    if (availability !== null)
      dispatch({ type: 'quiz', gate: { kind: 'unavailable', reason: availability } })
  }, [availability, dispatch])

  // The latest answer of the host is the gate.
  useEffect(() => {
    if (availability === null && view) dispatch({ type: 'quiz', gate: gateFromView(view) })
  }, [availability, view, dispatch])

  // Every new answer is also an outcome of a check, for the feedback. An answer
  // already in memory when the step opened is not one: it says nothing of "now".
  const seenView = useRef(view)
  useEffect(() => {
    if (!view || view === seenView.current) return
    seenView.current = view
    if (view.status === 'ready')
      dispatchCheckin({ type: 'answer', at: clock(), result: view.result })
    else dispatchCheckin({ type: 'error', at: clock() })
  }, [view])

  // One way to ask, for the button and for the automatic checks: it always shows
  // as a pending check, so nothing happens without the viewer seeing it.
  const check = useCallback(() => {
    if (!requestQuizResult || cmid === null) return
    dispatchCheckin({ type: 'check-start', at: clock() })
    requestQuizResult(cmid)
  }, [requestQuizResult, cmid])

  // A check nobody answers within 5 s says so and gives the button back.
  const pendingSince = checkin.pendingSince
  useEffect(() => {
    if (pendingSince === null) return
    return timers(
      () => dispatchCheckin({ type: 'timeout', at: clock() }),
      Math.max(0, pendingSince + CHECK_TIMEOUT_MS - clock())
    )
  }, [pendingSince])

  // Time passing: the age of the last check, and the moment the exit is due.
  const dueAt = escapeDueAt(checkin)
  useEffect(() => {
    const id = window.setInterval(
      () => dispatchCheckin({ type: 'tick', at: clock() }),
      AGE_REFRESH_MS
    )
    const cancelDue =
      dueAt === null
        ? null
        : timers(() => dispatchCheckin({ type: 'tick', at: clock() }), dueAt - clock())
    return () => {
      window.clearInterval(id)
      cancelDue?.()
    }
  }, [dueAt])

  // Ask for the result on every moment that can change it (see quizWatcher.ts).
  useEffect(() => {
    if (availability !== null || cmid === null || !requestQuizResult) return
    const watcher = createQuizWatcher({
      ask: check,
      answeredCount: getHostQuizReceivedCount,
      now: clock,
      schedule: timers,
      onSilent: () => {
        if (getHostQuizView(cmid) === null)
          dispatch({ type: 'quiz', gate: { kind: 'unavailable', reason: 'silent' } })
      },
    })
    let wasOpen = isHostOverlayOpen()
    const unsubscribeOverlay = subscribeHostOverlay(() => {
      const open = isHostOverlayOpen()
      if (wasOpen && !open) watcher.trigger('overlay-closed')
      wasOpen = open
    })
    const unsubscribeState = subscribeHostStateReceived(() => watcher.trigger('host-state'))
    const onVisible = () => {
      if (document.visibilityState === 'visible') watcher.trigger('visible')
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    watcher.trigger('open')
    return () => {
      watcher.dispose()
      unsubscribeOverlay()
      unsubscribeState()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [availability, cmid, requestQuizResult, check, dispatch])

  const gate = quizOf(state, step.key)
  const result = gate.kind === 'result' ? gate.result : null
  const finished = result !== null && classifyQuiz(result) === 'finished'
  const model = quizStepView({ gate, checkin, editor: state.editor })

  if (availability !== null || gate.kind === 'unavailable') {
    const reason = gate.kind === 'unavailable' ? gate.reason : (availability ?? 'unavailable')
    return (
      <div className="flow-pad space-y-4">
        {step.intro && <p className="flow-prose whitespace-pre-line">{step.intro}</p>}
        <FlowStatus role="status" icon={<Info size={18} strokeWidth={2.5} />} className="text-base">
          {text.quiz.unavailable[reason]}
        </FlowStatus>
      </div>
    )
  }

  // The outcome text of the author, else a neutral line. Never a promise.
  const outcome = !finished
    ? null
    : result.passedThreshold === true
      ? step.outcomeAbove?.trim() || null
      : result.passedThreshold === false
        ? step.outcomeBelow?.trim() || null
        : null
  const messageText: Record<string, string> = {
    not_started: text.quiz.notStarted,
    in_progress: text.quiz.inProgress,
    waiting: text.quiz.waiting,
    non_student: text.quiz.nonStudent,
    not_graded: text.quiz.notGraded,
  }
  const message = model.message ? messageText[model.message] : undefined

  return (
    <div className="flow-pad space-y-4">
      {step.intro && <p className="flow-prose whitespace-pre-line">{step.intro}</p>}
      {finished && (
        <FlowStatus
          role="status"
          icon={<CheckCircle2 size={20} strokeWidth={2.5} className="text-leaf-dark" />}
          className="border-soft rounded-md bg-leaf-tint p-3 text-base text-ink"
        >
          <span className="block font-bold whitespace-pre-line">{outcome ?? text.quiz.done}</span>
          {result.percent !== null && (
            <span className="block font-medium">{text.quiz.percent(result.percent)}</span>
          )}
          {result.pendingGrading && (
            <span className="block font-medium">{text.quiz.pendingGrading}</span>
          )}
        </FlowStatus>
      )}
      {message && (
        <FlowStatus
          role="status"
          icon={<Info size={18} strokeWidth={2.5} />}
          className="text-base text-ink"
        >
          {message}
        </FlowStatus>
      )}
      {model.editorNote && <p className="text-sm text-ink-soft">{text.quiz.editorNote}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={finished ? 'surface' : 'secondary'}
          onClick={() => {
            if (!embed || cmid === null) return
            dispatchCheckin({ type: 'opened', at: clock() })
            embed.openActivity(cmid)
          }}
        >
          {model.openLabel}
        </Button>
        <Button variant="ghost" size="sm" disabled={model.checkDisabled} onClick={check}>
          {model.checking && (
            <Loader2 size={16} strokeWidth={2.5} className="motion-safe:animate-spin" aria-hidden />
          )}
          {model.checkLabel}
        </Button>
      </div>
      {/* What the last check found, announced each time it changes, also when the
          answer is the same as before. */}
      <p aria-live="polite" role="status" className="min-h-[1.25rem] text-sm text-ink-soft">
        {model.checking ? text.quiz.checking : model.statusLine}
      </p>
      {/* The recorded way out. The region is always there, so its arrival is read. */}
      <div aria-live="polite" role="status">
        {model.escape && (
          <div className="border-soft flex flex-col items-start gap-2 rounded-md bg-surface-muted p-3">
            <p className="text-sm text-ink-soft">{text.quiz.escapeHint}</p>
            <Button variant="surface" size="sm" onClick={() => dispatch({ type: 'quiz-escape' })}>
              {text.quiz.escape}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
