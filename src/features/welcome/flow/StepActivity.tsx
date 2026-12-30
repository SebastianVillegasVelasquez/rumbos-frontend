import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react'
import { CheckCircle2, ExternalLink, Info, Loader2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { WelcomeMoodleActivityStep } from '../../../shared/model/welcome.ts'
import { useEmbed } from '../../embed/EmbedContext.ts'
import { useActivityList, useActivityView } from '../../embed/hostActivities.ts'
import {
  useHostActivitiesListable,
  useHostActivityAvailable,
  useHostEmbedAvailable,
} from '../../embed/hostCapabilities.ts'
import { useHostState } from '../../embed/hostState.ts'
import {
  ACTIVITY_OPEN_WAIT_MS,
  activityStepModel,
  type ActivityMessage,
} from './activityStepView.ts'
import type { FlowEvent, FlowState } from '../../../domains/flow/index.ts'
import { EmbeddedFileView } from './EmbeddedFileView.tsx'
import { FlowStatus } from './FlowStatus.tsx'
import { PreviewActivity } from './PreviewActivity.tsx'

const text = es.flow.activity

// What a step says when the activity did not open.
const FAILED: readonly ActivityMessage[] = [
  'forbidden',
  'certificate_locked',
  'certificate_failed',
  'silent',
]

// A step that opens an activity of the Moodle course in the host's overlay (contract v5.11).
// The app sends the cmid and nothing else; the host checks it, builds the address and tells
// what happened. The step is done when the activity was shown and then closed, and that is
// kept through the flow's own record (flow-step-done), like a video. Nothing here writes the
// student's Moodle completion: only the host's own view of the activity does.
interface StepActivityProps {
  step: WelcomeMoodleActivityStep
  state: FlowState
  dispatch: Dispatch<FlowEvent>
  // The activity is a certificate: its own button and a neutral "not yet" state.
  certificate?: boolean
  // Closes the flow and records nothing, offered when a mandatory step cannot be passed.
  onLeave?: () => void
  // The closing sheet: a file resource is shown inside it (contract v5.15) when the host can hand
  // it over, and opens in the overlay otherwise.
  embedded?: boolean
}

export const StepActivity = (props: StepActivityProps) =>
  props.state.mode === 'preview' ? (
    <PreviewStepActivity {...props} />
  ) : (
    <LiveStepActivity {...props} />
  )

const ignore = () => {}

// The editor's preview shows which activity the step points at, from the course's activity
// list (a read); the activity itself opens only on the button that says so.
const useActivityName = (cmid: number): string | null => {
  const embed = useEmbed()
  const list = useActivityList()
  const listable = useHostActivitiesListable()
  const requestActivities = embed?.requestActivities
  useEffect(() => {
    if (embed?.mode === 'editor' && listable && list.status === 'idle') requestActivities?.()
  }, [embed?.mode, listable, list.status, requestActivities])
  return embed?.mode === 'editor' && list.status === 'ready'
    ? (list.items.find((item) => item.cmid === cmid)?.name ?? null)
    : null
}

const PreviewStepActivity = ({ step, certificate, embedded }: StepActivityProps) => {
  const embed = useEmbed()
  // On the closing sheet "open for real" shows what the student sees: the file in place.
  const inPlace = useHostEmbedAvailable() && embedded === true && !certificate && embed !== null
  const [real, setReal] = useState(false)
  const hostCanOpen = useHostActivityAvailable()
  const activityName = useActivityName(step.cmid)
  if (real) return <LiveStepActivity step={step} dispatch={ignore} embedded />
  return (
    <div className="flow-pad">
      <PreviewActivity
        title={step.title}
        detail={activityName === null ? null : text.activityName(activityName)}
        onOpenForReal={
          embed
            ? () => {
                if (inPlace) setReal(true)
                else if (hostCanOpen) embed.openFlowActivity(step.cmid)
                else embed.openActivity(step.cmid)
              }
            : undefined
        }
      />
    </div>
  )
}

export const LiveStepActivity = ({
  step,
  dispatch,
  certificate,
  onLeave,
  embedded,
}: Omit<StepActivityProps, 'state'>) => {
  const embed = useEmbed()
  const hostCanOpen = useHostActivityAvailable()
  // A certificate keeps its own page: Moodle issues the PDF when its button is pressed.
  const canEmbed = useHostEmbedAvailable() && embedded === true && !certificate && embed !== null
  // Where a reopen goes: the page, until a file could not be shown there.
  const route = useRef<'page' | 'overlay'>('page')
  const view = useActivityView(step.cmid)
  const activityName = useActivityName(step.cmid)
  const hidden = useHostState()?.unavailableCmids.includes(step.cmid) ?? false
  const [silentFor, setSilentFor] = useState<number | null>(null)

  // The host got the request and never answered: say so and give the button back.
  const opening = view.status === 'opening' || view.status === 'embedding'
  useEffect(() => {
    if (!opening) return
    const id = window.setTimeout(() => setSilentFor(step.cmid), ACTIVITY_OPEN_WAIT_MS)
    return () => {
      window.clearTimeout(id)
      setSilentFor(null)
    }
  }, [opening, step.cmid])

  const model = activityStepModel({
    capability: embed !== null && (hostCanOpen || canEmbed),
    view,
    silent: silentFor === step.cmid,
    certificate,
    mandatory: step.mandatory,
    hidden,
  })

  // The activity cannot be shown at all: the step does not block and records `unavailable`.
  useEffect(() => {
    if (model.unavailable) dispatch({ type: 'unavailable' })
  }, [model.unavailable, dispatch])

  // Seen: opened, shown, then closed (the store only says so in that order).
  useEffect(() => {
    if (model.seen) dispatch({ type: 'activity-seen' })
  }, [model.seen, dispatch])

  // The file is asked for as the step is shown: the student came here for it.
  const embedFlowActivity = embed?.embedFlowActivity
  useEffect(() => {
    if (canEmbed && view.status === 'idle' && !hidden) embedFlowActivity?.(step.cmid)
  }, [canEmbed, view.status, hidden, embedFlowActivity, step.cmid])
  useEffect(() => {
    if (view.status === 'embed_failed') route.current = 'overlay'
  }, [view.status])

  // The file was shown: the student may say they are done. Leaving the sheet with it shown is
  // the same, so the host counts a file that was on screen and then closed, as for the overlay.
  const shownRef = useRef(false)
  const onShown = useCallback(() => {
    shownRef.current = true
  }, [])
  const finishEmbedded = embed?.finishEmbeddedActivity
  useEffect(
    () => () => {
      if (shownRef.current) finishEmbedded?.(step.cmid)
    },
    [finishEmbedded, step.cmid]
  )
  const embeddedView = view.status === 'embedded' ? view : null

  const press = () => {
    if (view.status === 'seen' && route.current === 'page' && canEmbed)
      embed?.embedFlowActivity(step.cmid)
    else embed?.openFlowActivity(step.cmid)
  }

  const label = model.openLabel === null ? null : text[model.openLabel]

  return (
    <div className="flow-pad space-y-4">
      <section
        aria-label={text.cardLabel(step.title)}
        aria-busy={model.busy}
        className="border-soft flex flex-col items-start gap-3 rounded-lg bg-surface p-4 text-ink"
      >
        <p className="text-lg font-bold">{step.title}</p>
        {activityName !== null && (
          <p className="text-sm font-semibold text-ink-soft">{text.activityName(activityName)}</p>
        )}
        {embeddedView !== null && (
          <>
            <EmbeddedFileView file={embeddedView.file} title={step.title} onShown={onShown} />
            <Button variant="secondary" onClick={() => embed?.finishEmbeddedActivity(step.cmid)}>
              <CheckCircle2 size={16} strokeWidth={2.5} aria-hidden />
              {text.embed.done}
            </Button>
          </>
        )}
        {label !== null && (
          <Button
            variant={model.seen ? 'surface' : 'secondary'}
            disabled={model.openDisabled}
            aria-label={`${label}: ${step.title}`}
            onClick={press}
          >
            {model.busy ? (
              <Loader2
                size={16}
                strokeWidth={2.5}
                className="motion-safe:animate-spin"
                aria-hidden
              />
            ) : (
              <ExternalLink size={16} strokeWidth={2.5} aria-hidden />
            )}
            {label}
          </Button>
        )}
      </section>
      {/* The region is always there, so each change of what it says is read out. */}
      <div aria-live="polite" role="status">
        <FlowStatus
          icon={
            model.seen ? (
              <CheckCircle2 size={20} strokeWidth={2.5} className="text-leaf-dark" />
            ) : (
              <Info size={18} strokeWidth={2.5} />
            )
          }
          className="text-base text-ink"
        >
          {text.messages[model.message]}
        </FlowStatus>
      </div>
      {FAILED.includes(model.message) && !model.escape && onLeave && (
        <Button variant="surface" size="sm" onClick={onLeave}>
          {text.backToMap}
        </Button>
      )}
      {model.escape && (
        <div className="border-soft flex flex-col items-start gap-2 rounded-md bg-surface-muted p-3">
          <p className="text-sm text-ink-soft">{text.escapeHint}</p>
          <Button variant="surface" size="sm" onClick={() => dispatch({ type: 'activity-escape' })}>
            {text.escape}
          </Button>
        </div>
      )}
    </div>
  )
}
