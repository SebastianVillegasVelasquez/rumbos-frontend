import { useEffect, useRef, useState, useSyncExternalStore, type Dispatch } from 'react'
import { Accessibility, CheckCircle2, Handshake, Info, Leaf, Play, RotateCcw } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { WelcomeSharedModuleStep } from '../../../shared/model/welcome.ts'
import { useEmbed } from '../../embed/EmbedContext.ts'
import { isHostOverlayOpen, subscribeHostOverlay } from '../../../shared/hostOverlay.ts'
import { useHostState } from '../../embed/hostState.ts'
import { FlowStatus } from './FlowStatus.tsx'
import type { FlowEvent, FlowState } from '../../../domains/flow/index.ts'
import { chime, useFlowGame } from './game.ts'
import { confettiRain } from '../../../fx/confetti.ts'
import { PreviewActivity } from './PreviewActivity.tsx'
import { holdsStudent, sharedModuleStatus } from './sharedModule.ts'

const text = es.flow.sharedModule

const PILLARS = [
  { id: 'sustainability', Icon: Leaf },
  { id: 'culture', Icon: Accessibility },
  { id: 'coexistence', Icon: Handshake },
] as const

// The gate to every course: three pillars that take their colour once the module is done.
const PillarGate = ({ lit }: { lit: boolean }) => (
  <div className={`pillar-gate ${lit ? 'is-lit' : ''}`}>
    <p className="pillar-beam">{lit ? text.gateOpen : text.gate}</p>
    <ul className="pillar-row" aria-label={text.pillarsLabel}>
      {PILLARS.map(({ id, Icon }) => (
        <li key={id} className="pillar" data-pillar={id}>
          <span className="pillar-shaft">
            <span className="pillar-medal" aria-hidden>
              <Icon strokeWidth={2.4} />
            </span>
            <span className="pillar-name">{text.pillars[id]}</span>
          </span>
        </li>
      ))}
    </ul>
    <span className="pillar-floor" aria-hidden />
  </div>
)

interface StepSharedModuleProps {
  step: WelcomeSharedModuleStep
  state: FlowState
  dispatch: Dispatch<FlowEvent>
}

// The module opens in the host's overlay like any activity of the map. The step is done when
// Moodle says the module is complete, never because it was opened.
export const StepSharedModule = ({ step, state, dispatch }: StepSharedModuleProps) => {
  const embed = useEmbed()
  const { sound } = useFlowGame()
  const preview = state.mode === 'preview'
  const status = sharedModuleStatus(useHostState(), step.cmid)
  const overlayOpen = useSyncExternalStore(subscribeHostOverlay, isHostOverlayOpen)
  const [opened, setOpened] = useState(false)
  const done = !preview && (status === 'done' || state.done[step.key]?.method === 'completed')

  useEffect(() => {
    if (preview) return
    if (status === 'done') dispatch({ type: 'module-done' })
    else if (!holdsStudent(status)) dispatch({ type: 'unavailable' })
  }, [preview, status, dispatch])

  // Only the student who has just finished it is cheered, not one who comes back to the step.
  const wasDone = useRef(done)
  useEffect(() => {
    if (done && !wasDone.current) {
      confettiRain()
      if (sound) chime([523, 659, 784, 1047])
    }
    wasDone.current = done
  }, [done, sound])

  const back = opened && !overlayOpen && !done
  const message = done
    ? text.messages.done
    : back && holdsStudent(status)
      ? text.messages[status === 'failed' ? 'failed' : 'unfinished']
      : text.messages[status]
  const canOpen = embed !== null && status !== 'missing' && status !== 'restricted'
  const openLabel = done ? text.reopen : opened || status === 'failed' ? text.resume : text.open

  return (
    <div className="flow-pad pillar-scene">
      <PillarGate lit={done} />
      <section className="pillar-card" aria-label={step.title}>
        <p className="pillar-once">{text.once}</p>
        <p className="pillar-lead">{done ? text.leadDone : text.lead}</p>
        {preview ? (
          <PreviewActivity
            title={step.title}
            onOpenForReal={embed ? () => embed.openActivity(step.cmid) : undefined}
          />
        ) : (
          <>
            {canOpen && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant={done ? 'surface' : 'secondary'}
                  onClick={() => {
                    setOpened(true)
                    embed.openActivity(step.cmid)
                  }}
                >
                  <Play size={18} strokeWidth={3} aria-hidden />
                  {openLabel}
                </Button>
                {back && holdsStudent(status) && (
                  <Button variant="ghost" size="sm" onClick={() => embed.requestState()}>
                    <RotateCcw size={16} strokeWidth={2.5} aria-hidden />
                    {text.check}
                  </Button>
                )}
              </div>
            )}
            {/* The region is always there, so each change of what it says is read out. */}
            <div aria-live="polite" role="status">
              <FlowStatus
                icon={
                  done ? (
                    <CheckCircle2 size={20} strokeWidth={2.5} className="text-leaf-dark" />
                  ) : (
                    <Info size={18} strokeWidth={2.5} />
                  )
                }
                className="text-base text-ink"
              >
                {message}
              </FlowStatus>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
