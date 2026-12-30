import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Stamp, X } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import { useClosingStatus } from '../../../assessment/index.ts'
import { resolveImageUrl } from '../../../assets/index.ts'
import { useHostHolder } from '../../../embed/index.ts'
import type { WelcomeStampStep } from '../../../../shared/model/welcome.ts'
import { burst, calm } from '../../../../fx/confetti.ts'
import { chime, useFlowGame } from '../../application/game.ts'
import { passportDate, passportMessage, ringText } from '../../domain/passport.ts'
import { stampFor, stampPictureId, type StampOutcome } from '../../domain/stamp.ts'

const text = es.flow.stamp

// How long after opening the stamp falls, and when it touches the paper (flow-passport.css).
const FALL_DELAY_MS = 500
const IMPACT_MS = 650

// The stamp the app draws when the author uploaded no picture.
const DrawnStamp = ({
  course,
  level,
  outcome,
  date,
}: {
  course: string
  level: string | null
  outcome: StampOutcome
  date: string
}) => {
  const word = outcome === 'passed' ? text.passed : text.visited
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={[level, word].filter(Boolean).join(' · ')}>
      <defs>
        <filter id="passport-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".85"
            numOctaves="2"
            seed="4"
            result="n"
          />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency=".55" seed="11" result="m" />
          <feColorMatrix
            in="m"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 2.3"
            result="k"
          />
          <feComposite in="d" in2="k" operator="in" />
        </filter>
        <path id="passport-arc-top" d="M34 100A66 66 0 0 1 166 100" />
        <path id="passport-arc-bottom" d="M22 100A78 78 0 0 0 178 100" />
      </defs>
      <g filter="url(#passport-rough)" fill="currentColor" stroke="currentColor">
        <circle cx="100" cy="100" r="94" fill="none" strokeWidth="4" />
        <circle cx="100" cy="100" r="88" fill="none" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="58" fill="none" strokeWidth="3" />
        <g stroke="none" fontWeight="900" textAnchor="middle">
          <text fontSize="11" letterSpacing="1">
            <textPath href="#passport-arc-top" startOffset="50%">
              {ringText(course)}
            </textPath>
          </text>
          <text fontSize="11.5" letterSpacing="1.6">
            <textPath href="#passport-arc-bottom" startOffset="50%">
              {ringText([level, word].filter(Boolean).join(' · '))}
            </textPath>
          </text>
          <text x="25" y="106" fontSize="15">
            ★
          </text>
          <text x="175" y="106" fontSize="15">
            ★
          </text>
          {level && level.length <= 5 && (
            <text x="100" y="79" fontSize="26">
              {level.toLocaleUpperCase('es-CO')}
            </text>
          )}
        </g>
        <path
          d="M72 108c9-5 19-5 28 0 9-5 19-5 28 0V90c-9-5-19-5-28 0-9-5-19-5-28 0z M100 90v18"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect x="50" y="118" width="100" height="20" rx="3" stroke="none" />
        <text
          className="passport-band"
          x="100"
          y="132.5"
          stroke="none"
          fontSize="12"
          fontWeight="900"
          textAnchor="middle"
        >
          {date.toLocaleUpperCase('es-CO')}
        </text>
      </g>
    </svg>
  )
}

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

  // The author's picture, unless it cannot be loaded: then the drawn stamp is the fallback.
  const pictureId = stampPictureId(step, outcome)
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())
  const picture = pictureId && !broken.has(pictureId) ? pictureId : null

  const name = live ? (holder.userName ?? '—') : text.sampleName
  const date = passportDate(live ? holder.courseCompletedAt : null)
  const level = step.label?.trim() || null
  const word = outcome === 'passed' ? text.passed : text.visited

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
                  <Field label={text.date} value={date} />
                </div>
              </div>
              <div className="passport-page passport-stamps">
                <span className="passport-label">{text.stamps}</span>
                <div ref={slot} className="passport-slot">
                  {run === 0 && <span className="passport-here">{text.here}</span>}
                  {run > 0 && (
                    <>
                      <div className="passport-ink">
                        {picture ? (
                          <img
                            src={resolveImageUrl(`/assets/${picture}`)}
                            alt={[level, word].filter(Boolean).join(' · ')}
                            data-stamp="custom"
                            onError={() => setBroken(new Set(broken).add(picture))}
                          />
                        ) : (
                          <div className="passport-stamp">
                            <DrawnStamp
                              course={courseName}
                              level={level}
                              outcome={outcome}
                              date={date}
                            />
                          </div>
                        )}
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
