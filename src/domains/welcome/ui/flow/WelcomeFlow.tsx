import { bagSteps, doneKeys, useSuitcase } from '../../../suitcase/index.ts'
import { resolveImageUrl } from '../../../assets/index.ts'
import {
  createFlowState,
  flowReducer,
  gateOf,
  isDone,
  newCompletions,
  toStepInfo,
  type FlowMode,
  type FlowStepInfo,
  type ProgressEntry,
  type FlowPersistence,
  isCertificateStep,
} from '../../../flow/index.ts'
import { useEmbed, getHostFullscreen } from '../../../embed/index.ts'
import {
  CLOSING_STATUS_KEY,
  finalPassed,
  type ClosingStatus,
  type JourneySettings,
} from '../../../assessment/index.ts'
import { LazyExamRunner } from '../../../assessment/ui/index.ts'
import { ClosingScene } from './ClosingScene.tsx'
import { useCallback, useEffect, useId, useReducer, useRef, useState } from 'react'
import { Hourglass } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { useDataSaver } from '../../../../fx/dataSaverStore.ts'
import { es } from '../../../../i18n/es.ts'
import type { FlowKey, WelcomeDocument, WelcomeStep } from '../../../../shared/model/welcome.ts'
import { useCurtainMusic } from '../../application/useCurtainMusic.ts'
import { PLACEHOLDER } from '../../domain/welcome.ts'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import type { Launch } from './StepAssessment.tsx'
import { FlowGameProvider } from './GameHud.tsx'
import type { FlowSimulation } from '../../domain/flowSimulation.ts'
import { FlowMusicChoice } from './FlowMusicChoice.tsx'
import { FlowStatus } from './FlowStatus.tsx'
import { FlowRoute } from './FlowRoute.tsx'
import { mayStartMusic, offersMusicChoice, previewSwitchStart } from '../../domain/musicChoice.ts'
import { wantsFullStage } from '../../domain/stagePolicy.ts'
import { waitingText } from '../../domain/waitingText.ts'
import { useCertificateCmids } from '../../application/useCertificates.ts'
import { FlowHeader } from './FlowHeader.tsx'
import { StepBody } from './StepBody.tsx'
import { nextLabelOf } from './nextLabel.ts'
import { trapFocus } from './trapFocus.ts'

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
  // The flow is over (completed, or a review or a preview closed), with what is done and
  // whether the student walked past the last step.
  onFinish: (done: ProgressEntry[], arrived: boolean) => void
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
  // The closing's suitcase: all it can hold (more than the steps shown while a certificate is
  // held back; the steps themselves when absent) and the backend's word on the exams.
  keepsakes?: readonly WelcomeStep[]
  closingStatus?: ClosingStatus | null
}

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
  keepsakes = steps,
  closingStatus = null,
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
  // What is done, as the progress bar counts it; a review starts with a clean state, so there it
  // is what was recorded before.
  const doneSteps =
    mode === 'review'
      ? doneKeys(steps, entries)
      : new Set(state.steps.filter((item) => isDone(state, item)).map((item) => item.key))
  // The same rule as the map's suitcase.
  const inBag: ReadonlySet<string> = new Set(
    bagSteps(keepsakes, suitcase.keys, doneSteps, finalPassed(closingStatus)).map(
      (item) => item.key
    )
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
      })),
      state.arrived
    )
  }, [state.finished, state.arrived, state.done, onFinish])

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
  const nextLabel = nextLabelOf({ step, state, flowKey, simulation, journeyTexts })
  // The boarding pass is its own night scene.
  const boarding =
    !simulation &&
    step.type === 'assessment' &&
    step.purpose === 'check_in' &&
    !boarded &&
    !state.assessment[step.key]

  const body = (
    <StepBody
      step={step}
      state={state}
      dispatch={dispatch}
      flowKey={flowKey}
      mode={mode}
      documents={documents}
      courseName={courseName}
      certificate={certificate}
      simulation={simulation}
      journeyTexts={journeyTexts}
      boarding={boarding}
      onBoard={() => setBoarded(true)}
      onLaunch={setLaunch}
      onNext={goNext}
      nextLabel={nextLabel}
      welcomeExtra={
        offersMusicChoice({ hasMusic, stepType: step.type }) ? (
          <FlowMusicChoice
            on={preview ? previewOn : music.on}
            track={track}
            dataSaver={dataSaver}
            onToggle={preview ? () => setPreviewOn((value) => !value) : music.toggle}
          />
        ) : null
      }
      onVideoStart={beginMusic}
      onVideoHold={hold}
    />
  )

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
  // The first welcome step is a hero: centered, with one centered primary action.
  const hero = step.type === 'welcome' && state.index === 0

  return (
    <FlowGameProvider
      stepKey={step.key}
      paid={flowKey === 'closing' ? inBag : doneSteps}
      remember={mode !== 'preview' && simulation === null}
    >
      <div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-label={flowKey === 'closing' ? text.closingDialog : text.dialog}
        onKeyDown={(event) => trapFocus(event, rootRef.current)}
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
              <FlowHeader
                state={state}
                total={total}
                kindName={kindName}
                mode={mode}
                dispatch={dispatch}
                onEnterFullscreen={onEnterFullscreen}
                pendingExam={pendingExam}
              />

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
                  certificates={certificates}
                  keepsakes={keepsakes}
                  closingStatus={closingStatus}
                  documents={documents}
                  title={title}
                  optional={!step.mandatory}
                  headingRef={headingRef}
                  body={body}
                  status={status}
                  onNext={goNext}
                  canNext={!blocked}
                  nextLabel={nextLabel}
                  noteId={noteId}
                  keep={suitcase.keep}
                  inBag={inBag}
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
