import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Stamp, X } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import { useClosingStatus } from '../../../assessment/index.ts'
import { useHostHolder } from '../../../embed/index.ts'
import type { WelcomeStampStep } from '../../../../shared/model/welcome.ts'
import { burst, calm } from '../../../../fx/confetti.ts'
import { chime, useFlowGame } from '../../application/game.ts'
import { completedAt, passportDate, passportMessage } from '../../domain/passport.ts'
import { stampFor } from '../../domain/stamp.ts'
import { StampMark } from './StampMark.tsx'

const text = es.flow.stamp

// How long after opening the stamp falls, and when it touches the paper (flow-passport.css).
const FALL_DELAY_MS = 500
const IMPACT_MS = 650

const StampTool = () => (
  <svg className="passport-tool" viewBox="0 0 110 114" aria-hidden>
    <g stroke="#12284a" strokeWidth="2.5">
      <rect x="38" y="2" width="34" height="14" rx="7" fill="#3b4592" />
      <rect x="44" y="12" width="22" height="62" rx="8" fill="#3b4592" />
      <rect x="44" y="40" width="22" height="9" fill="#ffc425" />
      <rect x="14" y="74" width="82" height="26" rx="10" fill="#12284a" />
      <rect x="22" y="100" width="66" height="12" rx="6" fill="#b5432f" />
    </g>
  </svg>
)

const Field = ({ label, value }: { label: string; value: string }) => (
  <div>
    <span className="passport-label">{label}</span>
    <span className="passport-value">{value}</span>
  </div>
)

export interface PassportStampProps {
  step: WelcomeStampStep
  title: string
  courseName: string
  // False in a preview or a simulation: nothing is read, and a sample name is shown.
  live: boolean
  // The footer's way on, and what it waits for.
  nextLabel: string
  canNext: boolean
  noteId: string
  status: ReactNode
  onNext: () => void
  closeLabel: string
  onClose: () => void
}

// The closing flow's passport: the traveller's page on the left, the stamp falling on the right.
// Stamping again is only for the eyes; nothing is written.
export const PassportStamp = ({
  step,
  title,
  courseName,
  live,
  nextLabel,
  canNext,
  noteId,
  status,
  onNext,
  closeLabel,
  onClose,
}: PassportStampProps) => {
  const { sound } = useFlowGame()
  const holder = useHostHolder()
  const closing = useClosingStatus(live)
  const outcome = stampFor(closing.data)
  // The result decides the stamp: it does not fall while that is still being read.
  const reading = live && closing.isFetching
  const [run, setRun] = useState(0)
  const [done, setDone] = useState(false)
  const slot = useRef<HTMLDivElement>(null)

  const name = live ? (holder.userName ?? '—') : text.sampleName
  const date = passportDate(live ? completedAt(holder.courseCompletedAt, closing.data) : null)
  const level = step.label?.trim() || null

  const stamp = () => {
    // With reduced motion there is no animation to wait for.
    setDone(calm())
    setRun((value) => value + 1)
  }

  useEffect(() => {
    if (reading || run > 0) return
    const timer = window.setTimeout(stamp, calm() ? 0 : FALL_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [reading, run])

  useEffect(() => {
    if (run === 0) return
    const timer = window.setTimeout(
      () => {
        if (slot.current) burst(slot.current, 30)
        if (sound) chime([196, 392])
      },
      calm() ? 0 : IMPACT_MS
    )
    return () => window.clearTimeout(timer)
    // Once per fall: switching the sound later must not fire it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])

  const trapFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return
    // The flow behind has its own trap: the passport keeps the keyboard while it is up.
    event.stopPropagation()
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')]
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

  return (
    <div className="passport-veil">
      <div
        className="passport"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={trapFocus}
      >
        <header>
          <h2>{title}</h2>
          <Button
            variant="surface"
            size="sm"
            dense
            autoFocus
            aria-label={closeLabel}
            onClick={onClose}
          >
            <X size={18} strokeWidth={3} aria-hidden />
          </Button>
        </header>
        <div className="passport-main">
          <div className={`passport-book ${run ? 'is-hit' : ''}`} key={`book-${run}`}>
            <div className="passport-pages">
              <div className="passport-page passport-holder">
                <p className="passport-brand">RUMBOS</p>
                <p className="passport-kicker">{text.kicker}</p>
                <Field label={text.holder} value={name} />
                <Field label={text.route} value={courseName} />
                <div className="passport-row">
                  {level && <Field label={text.level} value={level} />}
                  {date && <Field label={text.date} value={date} />}
                </div>
              </div>
              <div className="passport-page passport-stamps">
                <span className="passport-label">{text.stamps}</span>
                <div ref={slot} className="passport-slot">
                  {run === 0 && <span className="passport-here">{text.here}</span>}
                  {run > 0 && (
                    <>
                      <div className="passport-ink">
                        <StampMark step={step} course={courseName} outcome={outcome} date={date} />
                      </div>
                      <div
                        className="passport-drop"
                        onAnimationEnd={(event) => {
                          if (event.animationName === 'passport-lift') setDone(true)
                        }}
                      >
                        <StampTool />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
          <p className="passport-message" aria-live="polite">
            {done ? passportMessage(outcome, courseName, level) : text.stamping}
          </p>
        </div>
        <footer>
          {status}
          <Button variant="surface" disabled={!done} onClick={stamp}>
            <Stamp size={18} strokeWidth={2.5} aria-hidden />
            {text.again}
          </Button>
          <Button
            variant="secondary"
            aria-disabled={!canNext}
            aria-describedby={canNext ? undefined : noteId}
            className={canNext ? '' : 'flow-next-waiting'}
            onClick={onNext}
          >
            {nextLabel}
          </Button>
        </footer>
      </div>
    </div>
  )
}
