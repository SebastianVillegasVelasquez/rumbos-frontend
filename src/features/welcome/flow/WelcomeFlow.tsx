import { esJourney } from '../../../i18n/closingJourney.es.ts'
import { useSuitcase } from '../../../domains/suitcase/index.ts'
import { ClosingScene } from './ClosingScene.tsx'
import {
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ArrowLeft, Hourglass, Maximize2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { useDataSaver } from '../../../fx/dataSaverStore.ts'
import { es } from '../../../i18n/es.ts'
import { resolveImageUrl } from '../../assets/assetUrls.ts'
import type { FlowKey, WelcomeDocument, WelcomeStep } from '../../../shared/model/welcome.ts'
import { useEmbed } from '../../embed/EmbedContext.ts'
import { getHostFullscreen } from '../../embed/hostFullscreen.ts'
import { useCurtainMusic } from '../useCurtainMusic.ts'
import { PLACEHOLDER } from '../welcome.ts'
import {
  createFlowState,
  flowReducer,
  gateOf,
  newCompletions,
  toStepInfo,
  type FlowMode,
  type FlowStepInfo,
  type ProgressEntry,
} from '../../flow/flowReducer.ts'
import type { FlowPersistence } from '../../flow/flowPersistence.ts'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { CLOSING_STATUS_KEY } from '../../assessment/useClosingStatus.ts'
import { StepActivity } from './StepActivity.tsx'
import { StepHtml, StepPdf, StepQuiz, StepVideo, StepWelcome } from './FlowSteps.tsx'
import { LazyExamRunner } from '../../assessment/LazyExamRunner.tsx'
import { simLastFailure } from '../../assessment/journeySimulation.ts'
import { failureText, type JourneySettings } from '../../assessment/journeyTexts.ts'
import { StepAssessment, type Launch } from './StepAssessment.tsx'
import { StepPreviewExam } from './StepPreviewExam.tsx'
import { FlowGameProvider, GameControls } from './GameHud.tsx'
import { BoardingPass, StepRoute } from './StepExtras.tsx'
import { StepSharedModule } from './StepSharedModule.tsx'
import { StepSimulatedExam } from './StepSimulatedExam.tsx'
import type { FlowSimulation } from './flowSimulation.ts'
import { FlowMusicChoice } from './FlowMusicChoice.tsx'
import { FlowStatus } from './FlowStatus.tsx'
import { FlowRoute } from './FlowRoute.tsx'
import { mayStartMusic, offersMusicChoice, previewSwitchStart } from './musicChoice.ts'
import { wantsFullStage } from './stagePolicy.ts'
import { waitingText } from './waitingText.ts'
import { isCertificateStep } from '../../flow/certificate.ts'
import { useCertificateCmids } from './useCertificates.ts'

const text = es.flow

export interface WelcomeFlowProps {
  // Which guided flow this is; the welcome flow when absent.
  flowKey?: FlowKey
  steps: WelcomeStep[]
  mode: FlowMode
  entries: ProgressEntry[]
  persistence: FlowPersistence | null
  documents: WelcomeDocument[]
  // The course name for the {curso} placeholder in step titles.
  courseName: string
  imageUrl: string
  hasMusic: boolean
  track?: { title: string; coverUrl: string | null; startAfterInteraction: boolean } | null
  // Enters fullscreen; null while there is nothing to offer.
  onEnterFullscreen?: (() => void) | null
  // The flow is over (completed, or a review or a preview closed), with what is done.
  onFinish: (done: ProgressEntry[]) => void
  // Set when "Simular recorrido" plays this flow (always in preview): the exam step takes a
  // simulated result and feeds the simulation's state.
  simulation?: FlowSimulation | null
  // The map's own words for a failed final (the closing flow's exam step).
  journeyTexts?: JourneySettings | null
  // A certificate step is being held back until an exam is passed (closingStepsFor): the
  // flow must not be left before the backend has said how the attempt went.
  certificateWithheld?: boolean
  // The certificate activities the caller knows of; the course's own when absent.
  certificates?: ReadonlySet<number>
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'

// The welcome flow: a full-screen dialog over the map with the step indicator,
// the content of the current step (which scrolls inside itself), "Atrás" and
// "Continuar". The player only renders: what each step needs and what counts as
// done is the pure reducer (flowReducer.ts). No swipe to advance, it would
// bypass the gating.
const WelcomeFlow = ({
  flowKey = 'welcome',
  steps,
  mode,
  entries,
  persistence,
  documents,
  courseName,
  imageUrl,
  hasMusic,
  track = null,
  onEnterFullscreen = null,
  onFinish,
  simulation = null,
  journeyTexts = null,
  certificateWithheld = false,
  certificates: knownCertificates,
}: WelcomeFlowProps) => {
  const dataSaver = useDataSaver().active
  const queryClient = useQueryClient()
  // The editing role (a teacher or manager) is usually not a student, so Moodle has
  // no attempt of theirs to find: a quiz step never blocks them.
  const embed = useEmbed()
  // A preview blocks nobody either: it exists to look at every step, and it launches nothing.
  const editorRole = embed?.role === 'editor' || mode === 'preview'
  // A student's real visit keeps its suitcase on the server; a preview or a simulation does not.
  const suitcase = useSuitcase(
    flowKey === 'closing' && mode === 'normal' && !editorRole && simulation === null
  )
  const courseCertificates = useCertificateCmids()
  const certificates = knownCertificates ?? courseCertificates
  const infos = () => steps.map((item) => toStepInfo(item, certificates))
  const [state, dispatch] = useReducer(flowReducer, undefined, () =>
    createFlowState(infos(), entries, mode, editorRole, simulation !== null)
  )
  // Read through a ref: a new context object must not leave and re-enter the stage.
  const requestFullscreenRef = useRef(embed?.requestFullscreen)
  const hostRequestFullscreen = embed?.requestFullscreen
  useEffect(() => {
    requestFullscreenRef.current = hostRequestFullscreen
  }, [hostRequestFullscreen])
  const fullStage = wantsFullStage({
    embedded: embed !== null,
    mode,
    hasMandatoryStep: steps.some((item) => item.mandatory),
  })
  // A mandatory flow opens in the stage of its own (the host's fullscreen) and
  // gives the room back when it is over. Only what this flow entered is left: a
  // viewer who was already fullscreen stays so. The viewer can leave it earlier
  // with the host's exit control; the flow does not pull them back in.
  useEffect(() => {
    const request = requestFullscreenRef.current
    if (!fullStage || !request || getHostFullscreen()) return
    request(true)
    return () => requestFullscreenRef.current?.(false)
  }, [fullStage])
  // The native check-in runs in this same stage once the student starts it.
  const [launch, setLaunch] = useState<Launch | null>(null)
  const [boarded, setBoarded] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const noteId = useId()

  const music = useCurtainMusic({
    enabled: hasMusic && mode !== 'preview',
    startAfterInteraction: track?.startAfterInteraction ?? false,
  })
  // The editor's preview: the switch answers from memory only (nothing plays, the
  // saved mute is neither read nor written).
  const preview = mode === 'preview'
  const [previewOn, setPreviewOn] = useState(() =>
    previewSwitchStart({
      startAfterInteraction: track?.startAfterInteraction ?? false,
      dataSaver,
    })
  )
  const beganRef = useRef(false)
  const beginMusic = useCallback(() => {
    // The first primary button, from the welcome on, is the gesture that starts the music.
    if (beganRef.current || !mayStartMusic(steps, state.index)) return
    beganRef.current = true
    music.begin()
  }, [music, steps, state.index])
  const hold = music.hold

  // The steps can change under an open flow: the state follows them, during render so that
  // nothing is drawn from two different lists.
  // A certificate recognised late changes what counts, so it is part of what is compared.
  const signature = (list: FlowStepInfo[]) =>
    list.map((item) => `${item.key}:${item.certificate === true}`).join()
  if (!state.finished && signature(state.steps) !== signature(infos()))
    dispatch({ type: 'steps', steps: infos() })

  const step = steps[Math.min(state.index, steps.length - 1)]
  const gate = gateOf(state)
  const statusFetching = useIsFetching({ queryKey: CLOSING_STATUS_KEY }) > 0
  const verdictPending =
    certificateWithheld &&
    statusFetching &&
    step.type === 'assessment' &&
    step.purpose === 'final' &&
    state.assessment[step.key] === 'done'
  const total = steps.length
  const title = step.title.split(PLACEHOLDER).join(courseName)

  // What the transition made newly done goes to the persistence (never in review
  // or preview: newCompletions is empty there).
  const previous = useRef(state)
  useEffect(() => {
    const completions = newCompletions(previous.current, state)
    previous.current = state
    if (completions.length > 0) persistence?.record(completions)
  }, [state, persistence])

  useEffect(() => {
    if (!state.finished) return
    onFinish(
      Object.entries(state.done).map(([stepKey, { revision, method }]) => ({
        stepKey,
        revision,
        method,
      }))
    )
  }, [state.finished, state.done, onFinish])

  // Focus the heading on each step, and announce it.
  useEffect(() => {
    headingRef.current?.focus()
  }, [state.index])

  // Visible seconds of the step (tab visible only), for the timed steps.
  const timed = step.type === 'html' || step.type === 'pdf'
  useEffect(() => {
    if (!timed) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') dispatch({ type: 'tick' })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [timed, state.index])

  const trapFocus = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    const items = [...(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const isLast = state.index === total - 1
  const certificate = isCertificateStep(step, certificates)
  const note = waitingText(state, certificate)
  const blocked = !gate.canContinue || verdictPending
  const goNext = () => {
    if (blocked) return
    beginMusic()
    dispatch({ type: 'next' })
  }
  // A simulation's journey needs the check-in's result: until it has one, the way past the
  // other steps is a jump to the exam, not a way out of the flow.
  const pendingExam =
    simulation === null || simulation.checkin !== null
      ? -1
      : steps.findIndex((item) => item.type === 'assessment' && item.purpose === 'check_in')
  const skipVisible = mode === 'preview' && pendingExam === -1
  const jumpVisible = pendingExam !== -1 && pendingExam !== state.index

  function nextLabelOf() {
    if (step.type === 'welcome' && step.buttonLabel?.trim()) return step.buttonLabel.trim()
    if (step.type === 'welcome' && state.index === 0)
      return flowKey === 'closing' ? esJourney.collect : es.welcome.start
    // A simulated failed final is on screen: its button may carry the author's own words.
    if (simulation && step.type === 'assessment' && step.purpose === 'final') {
      const attempt =
        state.assessment[step.key] === 'done' ? simLastFailure(simulation, simulation.rules) : null
      const own =
        attempt === null
          ? ''
          : failureText(journeyTexts, {
              attempt,
              max: simulation.rules.finalMaxAttempts,
              threshold: simulation.rules.policy.pass_percent,
            }).ctaLabel
      if (own) return own
    }
    return isLast ? text.finish : text.next
  }
  const nextLabel = nextLabelOf()

  const body = (() => {
    switch (step.type) {
      case 'welcome':
        return (
          <StepWelcome
            message={step.message}
            extra={
              offersMusicChoice({ hasMusic, stepType: step.type }) ? (
                <FlowMusicChoice
                  on={preview ? previewOn : music.on}
                  track={track}
                  dataSaver={dataSaver}
                  onToggle={preview ? () => setPreviewOn((value) => !value) : music.toggle}
                />
              ) : null
            }
          />
        )
      case 'video':
        return <StepVideo key={step.key} step={step} onStart={beginMusic} onHold={hold} />
      case 'html':
        return <StepHtml key={step.key} step={step} state={state} dispatch={dispatch} />
      case 'pdf':
        return (
          <StepPdf
            key={step.key}
            step={step}
            document={documents.find((item) => item.assetId === step.assetId) ?? null}
            state={state}
            dispatch={dispatch}
          />
        )
      case 'assessment':
        if (simulation)
          return (
            <StepSimulatedExam
              key={step.key}
              step={step}
              state={state}
              dispatch={dispatch}
              simulation={simulation}
              journeyTexts={journeyTexts}
            />
          )
        // A preview never reaches the exam itself: no list, no "Empezar", no attempt.
        // The boarding pass leads to the diagnostic; torn once per visit.
        if (step.purpose === 'check_in' && !boarded && !state.assessment[step.key])
          return (
            <BoardingPass step={step} courseName={courseName} onBoard={() => setBoarded(true)} />
          )
        if (mode === 'preview') return <StepPreviewExam key={step.key} />
        return (
          <StepAssessment
            key={step.key}
            step={step}
            state={state}
            dispatch={dispatch}
            onLaunch={setLaunch}
          />
        )
      case 'route':
        return (
          <StepRoute
            key={step.key}
            step={step}
            completed={state.acked[step.key] === true}
            onLeave={goNext}
            leaveLabel={nextLabelOf()}
            onComplete={() => dispatch({ type: 'ack', checked: true })}
          />
        )
      // The passport is its own dialog (ClosingScene).
      case 'stamp':
        return null
      case 'quiz':
        return <StepQuiz key={step.key} step={step} state={state} dispatch={dispatch} />
      case 'shared_module':
        return <StepSharedModule key={step.key} step={step} state={state} dispatch={dispatch} />
      case 'moodle_activity':
        return (
          <StepActivity
            key={step.key}
            step={step}
            state={state}
            dispatch={dispatch}
            certificate={certificate}
            embedded={flowKey === 'closing'}
            // Only where "Continuar" is closed: elsewhere the footer already moves on.
            onLeave={
              mode === 'normal' && step.mandatory ? () => dispatch({ type: 'close' }) : undefined
            }
          />
        )
    }
  })()

  const status = (note || gate.canSkip) && (
    <div className="mb-3 flex flex-wrap items-center justify-center gap-3 px-3">
      {note && (
        <FlowStatus
          id={noteId}
          icon={<Hourglass size={16} strokeWidth={2.5} />}
          className="flow-pill"
        >
          {note}
        </FlowStatus>
      )}
      {gate.canSkip && (
        <Button variant="surface" dense onClick={() => dispatch({ type: 'skip' })}>
          {text.skip}
        </Button>
      )}
    </div>
  )

  const kindName = certificate ? es.activityTypes.customcert : text.stepKinds[step.type]
  // The boarding pass is its own night scene.
  const boarding =
    !simulation &&
    step.type === 'assessment' &&
    step.purpose === 'check_in' &&
    !boarded &&
    !state.assessment[step.key]
  // The first welcome step is a hero: centered, with one centered primary action.
  const hero = step.type === 'welcome' && state.index === 0

  return (
    <FlowGameProvider>
      <div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-label={flowKey === 'closing' ? text.closingDialog : text.dialog}
        onKeyDown={trapFocus}
        className="absolute inset-0 z-50 flex flex-col overflow-clip bg-ink text-white"
      >
        <div
          aria-hidden
          className="absolute inset-0 scale-110 bg-cover bg-center"
          style={{
            backgroundImage: `url(${JSON.stringify(resolveImageUrl(imageUrl))})`,
            filter: 'blur(14px)',
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: 'var(--flow-stage-overlay)' }}
        />

        {launch && step.type === 'assessment' ? (
          <LazyExamRunner
            purpose={step.purpose}
            info={launch.info}
            policy={launch.policy}
            preview={launch.preview}
            journeyTexts={journeyTexts}
            // Submitted or expired, whatever the result: the check-in is a baseline, and a
            // failed final may leave the flow. Neither reaches a certificate: that step exists
            // only after a pass (closingStepsFor).
            onFinished={() => {
              dispatch({ type: 'assessment-done' })
              // The backend decides what the result means for the journey: ask again.
              void queryClient.invalidateQueries({ queryKey: CLOSING_STATUS_KEY })
            }}
            onExit={() => {
              // Leaving after a result goes on; leaving before one returns to the step.
              // While the verdict is on its way, stay on the step: a pass adds one after it.
              if (state.assessment[step.key] && !verdictPending) dispatch({ type: 'next' })
              setLaunch(null)
            }}
            onFallback={() => {
              setLaunch(null)
              dispatch({ type: 'assessment-escape' })
            }}
            exitLabel={state.assessment[step.key] ? text.next : undefined}
          />
        ) : (
          <div className="flow-stage flow-world relative">
            <div
              className="flow-card"
              data-scene={flowKey === 'closing' ? 'journey' : boarding ? 'night' : 'day'}
              data-step={step.type}
            >
              <header className="flow-card-head">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  {state.index > 0 && (
                    <Button
                      variant="surface"
                      size="sm"
                      dense
                      aria-label={text.back}
                      onClick={() => dispatch({ type: 'back' })}
                    >
                      <ArrowLeft size={16} strokeWidth={3} aria-hidden />
                    </Button>
                  )}
                  <p className="flow-pill mr-auto text-sm font-bold">
                    {/* A phone has room for the count only; the full line is still read out. */}
                    <span className="max-sm:sr-only">
                      {text.stepLine(state.index + 1, total, kindName)}
                    </span>
                    <span aria-hidden className="sm:hidden">
                      {state.index + 1}/{total}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <GameControls />
                    {onEnterFullscreen && (
                      <Button variant="surface" size="sm" dense onClick={onEnterFullscreen}>
                        <Maximize2 size={16} strokeWidth={2.5} aria-hidden />
                        {/* Icon only on a narrow window; the name stays for assistive tech. */}
                        <span className="max-[480px]:sr-only">{es.welcome.fullscreen}</span>
                      </Button>
                    )}
                    {jumpVisible && (
                      <Button
                        variant="surface"
                        size="sm"
                        dense
                        onClick={() => dispatch({ type: 'jump', index: pendingExam })}
                      >
                        {text.jumpToExam}
                      </Button>
                    )}
                    {(mode === 'review' || skipVisible) && (
                      <Button
                        variant="surface"
                        size="sm"
                        dense
                        onClick={() => dispatch({ type: 'close' })}
                      >
                        {mode === 'review' ? text.close : text.skipPreview}
                      </Button>
                    )}
                  </div>
                </div>
              </header>

              {mode !== 'normal' && (
                <p
                  role="note"
                  className="flex-none bg-sun-tint px-[var(--flow-pad)] py-2 text-sm font-semibold text-sun-dark"
                >
                  {mode === 'review' ? text.review : text.preview}
                </p>
              )}

              {flowKey === 'closing' ? (
                <ClosingScene
                  state={state}
                  steps={steps}
                  dispatch={dispatch}
                  certificates={steps.map((item) => isCertificateStep(item, certificates))}
                  title={title}
                  optional={!step.mandatory}
                  headingRef={headingRef}
                  body={body}
                  status={status}
                  onNext={goNext}
                  canNext={!blocked}
                  nextLabel={nextLabel}
                  noteId={noteId}
                  suitcase={suitcase}
                  passport={{ courseName, live: mode !== 'preview' && !simulation }}
                />
              ) : (
                <>
                  <div className="flow-card-scroll">
                    <div
                      key={step.key}
                      className={`flow-scene-body flex flex-col ${dataSaver ? '' : 'flow-step-in'}`}
                    >
                      <div className={boarding ? 'sr-only' : 'flow-title-zone text-center'}>
                        {hero && (
                          <p className="mb-2 text-sm font-extrabold tracking-wide text-primary uppercase">
                            {text.stage.eyebrow}
                          </p>
                        )}
                        <h1
                          ref={headingRef}
                          tabIndex={-1}
                          className="flow-title font-heading font-extrabold outline-none"
                        >
                          {title}
                          {!step.mandatory && (
                            <span className="ml-2 align-middle text-sm font-bold text-ink-soft">
                              ({text.optionalTag})
                            </span>
                          )}
                        </h1>
                      </div>
                      {body}
                    </div>
                  </div>

                  {status}
                  {/* A route step draws its own path: never two at once. */}
                  <div hidden={step.type === 'route'}>
                    <FlowRoute
                      state={state}
                      steps={steps}
                      dispatch={dispatch}
                      onNext={goNext}
                      canNext={!blocked}
                      nextLabel={nextLabel}
                      noteId={noteId}
                      label={text.progress}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        <p aria-live="polite" role="status" className="sr-only">
          {text.announce(state.index + 1, total, title)}
        </p>
      </div>
    </FlowGameProvider>
  )
}

export default WelcomeFlow
