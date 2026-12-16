import { useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, Stamp } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import { useClosingStatus } from '../../assessment/useClosingStatus.ts'
import type { WelcomeAssessmentStep, WelcomeRouteStep } from '../../course-map/data/types.ts'
import { burst, calm, chime, useFlowGame } from './game.ts'
import { GameHud } from './GameHud.tsx'
import { routeLayout } from './routeLayout.ts'
import { stampFor } from './stamp.ts'

const text = es.flow

// ---- boarding pass: the way into the check-in ------------------------------------

export const BoardingPass = ({
  step,
  courseName,
  onBoard,
}: {
  step: WelcomeAssessmentStep
  courseName: string
  onBoard: () => void
}) => {
  const { sound } = useFlowGame()
  const [torn, setTorn] = useState(false)
  const stub = useRef<HTMLDivElement>(null)

  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (calm()) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width - 0.5
    const y = 0.5 - (event.clientY - box.top) / box.height
    event.currentTarget.style.transform = `rotateX(${y * 8}deg) rotateY(${x * 8}deg)`
  }

  return (
    <div className="flow-pad">
      <div className="pass-sky">
        <svg className="pass-route" viewBox="0 0 900 490" preserveAspectRatio="none" aria-hidden>
          <path d="M-40 150C180 20 520 20 940 110" />
        </svg>
        <i className="pass-cloud" style={{ top: 50 }} aria-hidden />
        <i className="pass-cloud" style={{ top: 330, animationDelay: '-17s' }} aria-hidden />
        <svg className="pass-plane" viewBox="0 0 48 48" aria-hidden>
          <path d="M46 24c0-2-2-3-5-3h-9L20 5h-5l6 16h-9l-5-6H3l3 9-3 9h4l5-6h9l-6 16h5l12-16h9c3 0 5-1 5-3Z" />
        </svg>
        <h2
          className="relative text-center font-heading text-3xl font-extrabold text-white"
          role="status"
        >
          {torn ? text.pass.welcome : text.pass.ready}
        </h2>
        <div className="relative w-full max-w-3xl [perspective:900px]">
          <div
            className={`pass-ticket ${torn ? 'is-torn' : ''}`}
            onPointerMove={tilt}
            onPointerLeave={(event) => (event.currentTarget.style.transform = '')}
          >
            <div className="pass-main">
              <p className="flex justify-between bg-coral-dark px-6 py-2 text-xs font-extrabold tracking-widest text-white uppercase">
                <span>{text.pass.heading}</span>
                <span>Rumbos</span>
              </p>
              <div className="space-y-3 p-5">
                <div className="flex items-center gap-4">
                  <p className="pass-label">
                    {text.pass.fromLabel}
                    <b>{step.passFrom || text.pass.from}</b>
                  </p>
                  <i className="flex-1 border-t-[3px] border-dotted border-ink/40" aria-hidden />
                  <p className="pass-label">
                    {text.pass.toLabel}
                    <b>{step.passTo || text.pass.to}</b>
                  </p>
                </div>
                <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-bold">
                  <p>
                    <span className="block text-xs text-ink-soft uppercase">
                      {text.pass.course}
                    </span>
                    {courseName}
                  </p>
                  <p>
                    <span className="block text-xs text-ink-soft uppercase">{text.pass.gate}</span>
                    {step.title}
                  </p>
                </div>
                <div className="pass-code" aria-hidden />
              </div>
              <p className="pass-aboard" aria-hidden>
                {text.pass.aboard}
              </p>
            </div>
            <div className="pass-stub" ref={stub}>
              <Button
                variant="surface"
                disabled={torn}
                onClick={() => {
                  setTorn(true)
                  if (stub.current) burst(stub.current, 60)
                  if (sound) chime([523, 659, 784])
                }}
              >
                {torn ? text.pass.done : text.pass.board}
              </Button>
              {!torn && <p className="text-xs font-bold text-ink">{text.pass.tear}</p>}
            </div>
          </div>
        </div>
        <Button
          variant="secondary"
          className={torn ? 'game-beat relative' : 'invisible'}
          onClick={onBoard}
        >
          {text.pass.start}
          <ArrowRight size={18} strokeWidth={3} aria-hidden />
        </Button>
      </div>
    </div>
  )
}

// ---- route: one question per stop, retried until right ---------------------------

const Traveller = () => (
  <svg viewBox="0 0 40 46" className="size-full" aria-hidden>
    <path d="M20 46C8 30 3 24 3 17a17 17 0 1 1 34 0c0 7-5 13-17 29Z" fill="#b5432f" />
    <rect x="11" y="13" width="18" height="13" rx="3" fill="#fff" />
    <path d="M16 13v-3h8v3" stroke="#fff" strokeWidth="2.5" fill="none" />
  </svg>
)

export const StepRoute = ({
  step,
  completed,
  onComplete,
}: {
  step: WelcomeRouteStep
  completed: boolean
  onComplete: () => void
}) => {
  const { reward } = useFlowGame()
  const count = step.stops.length
  // Stops won so far, and the one on screen (an earlier one can be revisited).
  const [won, setWon] = useState(completed ? count : 0)
  const [at, setAt] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const { points, path, progress } = routeLayout(count)
  const here = Math.min(at, count - 1)
  const stop = step.stops[here]
  const place = ([x, y]: [number, number]) => ({ left: `${x / 8}%`, top: `${y / 2.5}%` })

  const answer = (option: number, button: Element) => {
    if (option !== stop.correct) return setWrong(option)
    setWrong(null)
    reward(25, button)
    setWon(here + 1)
    if (here + 1 === count) onComplete()
    else setAt(here + 1)
  }

  return (
    <div className="flow-pad flex flex-col gap-3">
      <GameHud>
        <ul className="flex gap-2" aria-label={text.route.stamps(won, count)}>
          {step.stops.map((_, i) => (
            <li key={i} className={`route-seal ${i < won ? 'is-got game-pop' : ''}`}>
              {i < won ? i + 1 : ''}
            </li>
          ))}
        </ul>
      </GameHud>
      <div className="relative mt-4 h-52">
        <svg
          className="absolute inset-0 size-full"
          viewBox="0 0 800 250"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path d={path} className="route-ground" />
          <path
            d={path}
            className="route-walked"
            pathLength={1}
            style={{ strokeDashoffset: 1 - progress(here) }}
          />
        </svg>
        {points.map((point, i) => (
          <button
            key={i}
            type="button"
            disabled={i > won}
            aria-label={step.stops[i].title}
            aria-current={i === here ? 'step' : undefined}
            onClick={() => {
              setAt(i)
              setWrong(null)
            }}
            className={`route-node ${i < won ? 'is-won' : i === here ? 'is-current game-beat' : ''}`}
            style={place(point)}
          >
            {i < won ? '✓' : i + 1}
          </button>
        ))}
        <span className="route-me" style={place(points[here])}>
          <Traveller />
        </span>
      </div>
      <div className="border-soft min-h-40 rounded-lg bg-surface p-4 text-ink" aria-live="polite">
        <h2 className="font-heading text-xl font-extrabold">
          {text.route.stop(here + 1, stop.title)}
        </h2>
        {here < won ? (
          <p className="mt-2 font-bold">{won === count ? text.route.complete : text.route.got}</p>
        ) : (
          <>
            <p className="mt-1 font-bold">{stop.question}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              {stop.options.map((option, i) => (
                <Button
                  key={`${here}-${i}`}
                  variant="surface"
                  className={wrong === i ? 'game-shake' : ''}
                  onClick={(event) => answer(i, event.currentTarget)}
                >
                  {option}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-sm font-bold text-danger">
              {wrong === null ? '' : text.route.retry}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

// ---- stamp: what really happened -------------------------------------------------

export const StepStamp = ({
  label,
  courseName,
  live,
}: {
  label?: string | null
  courseName: string
  live: boolean
}) => {
  const { sound } = useFlowGame()
  const [stamped, setStamped] = useState(0)
  const page = useRef<HTMLDivElement>(null)
  // A preview reads nothing: it shows the plain visit stamp.
  const status = useClosingStatus(live)
  const passed = stampFor(status.data) === 'passed'
  return (
    <div className="flow-pad flex flex-col items-center gap-4">
      <div ref={page} className="passport-page">
        <p className="font-heading text-2xl font-extrabold">{text.stamp.passport}</p>
        <p className="text-sm font-bold text-ink-soft">{courseName}</p>
        {stamped > 0 && (
          <p
            key={stamped}
            role="status"
            className={`passport-stamp ${passed ? 'text-leaf-dark' : 'text-coral-dark'}`}
          >
            {label && <span>{label}</span>}
            <span>{passed ? text.stamp.passed : text.stamp.visited}</span>
          </p>
        )}
      </div>
      <Button
        variant="secondary"
        disabled={live && status.isLoading}
        onClick={() => {
          setStamped(stamped + 1)
          if (page.current) burst(page.current, 30)
          if (sound) chime([196, 392])
        }}
      >
        <Stamp size={18} strokeWidth={2.5} aria-hidden />
        {stamped ? text.stamp.again : text.stamp.action}
      </Button>
    </div>
  )
}
