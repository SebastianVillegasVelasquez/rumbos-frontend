import { useEffect, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import { ArrowRight, Flag, Map as MapIcon, Stamp, Star, Ticket, Trophy } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import { useClosingStatus } from '../../assessment/useClosingStatus.ts'
import type { WelcomeAssessmentStep, WelcomeRouteStep } from '../../course-map/data/types.ts'
import { burst, calm, chime, useFlowGame } from './game.ts'
import { routeLayout } from './routeLayout.ts'
import { resolveImageUrl } from '../../course-map/data/assets.ts'
import { stampFor, stampPictureId } from './stamp.ts'
import { Hiker, RouteScenery } from './RouteScenery.tsx'
import { usePhone } from './usePhone.ts'
import { useWalkTo, WALK_MS } from './useWalkTo.ts'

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
                <span>{step.passBrand || text.pass.brand}</span>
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
                // Checking in is the point of this screen; going on is the lesser choice.
                variant={torn ? 'surface' : 'secondary'}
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

// ---- route: the way through the course, explained stop by stop ---------------------

// scrollIntoView would also scroll the Moodle page around the frame.
const scrollWithin = (item: Element | undefined, smooth: boolean) => {
  if (!item) return
  let box = item.parentElement
  while (
    box &&
    !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))
  )
    box = box.parentElement
  box?.scrollBy({
    top: item.getBoundingClientRect().top - box.getBoundingClientRect().top - 8,
    behavior: smooth ? 'smooth' : 'auto',
  })
}

// Only decoration: the stops carry no icon of their own.
const STOP_ICONS = [Flag, Ticket, MapIcon, Star]

export const StepRoute = ({
  step,
  completed,
  onComplete,
  onLeave,
  leaveLabel,
}: {
  step: WelcomeRouteStep
  completed: boolean
  onComplete: () => void
  // The flag after the last stop goes on with the flow.
  onLeave: () => void
  leaveLabel: string
}) => {
  const { reward } = useFlowGame()
  const count = step.stops.length
  const [at, setAt] = useState(0)
  // The furthest stop reached; the ones before it can be read again.
  const [reached, setReached] = useState(completed ? count - 1 : 0)
  const { points, path, progress } = routeLayout(count + 1)
  const here = Math.min(at, count - 1)
  // What is written changes when the hiker gets there.
  const [shown, setShown] = useState(here)
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(here), calm() ? 0 : WALK_MS)
    return () => window.clearTimeout(timer)
  }, [here])
  const { going, go } = useWalkTo(here)
  const walking = shown !== here || going !== null
  const stop = step.stops[Math.min(shown, count - 1)]
  const place = ([x, y]: [number, number]) => ({ left: `${x / 8}%`, top: `${y / 2.5}%` })

  // A single stop is read by opening the step.
  useEffect(() => {
    if (count === 1 && !completed) onComplete()
  }, [count, completed, onComplete])

  const visit = (to: number, button: Element) => {
    setAt(to)
    if (to <= reached) return
    reward(10, button)
    setReached(to)
    if (to === count - 1) onComplete()
  }
  const open = reached === count - 1
  const phone = usePhone()
  // A phone: opening a stop brings it to the top, so the next one shows below it.
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (at > 0) scrollWithin(list.current?.children[at], !calm())
  }, [at])
  const stage = count === 1 ? 4 : Math.round((reached / (count - 1)) * 4)

  // A phone: the road runs down the screen and the stop being read opens in place.
  if (phone)
    return (
      <div className="flow-pad route-scene" data-stage={stage}>
        <RouteScenery />
        {step.intro && <p className="flow-prose route-intro">{step.intro}</p>}
        <ol ref={list} className="route-list">
          {step.stops.map((item, i) => {
            const glows = i === here + 1
            const Icon = STOP_ICONS[i % STOP_ICONS.length]
            return (
              <li key={i} className={i <= reached ? 'is-walked' : ''}>
                <button
                  type="button"
                  disabled={i > reached + 1}
                  aria-label={text.route.stop(i + 1, item.title)}
                  aria-current={i === here ? 'step' : undefined}
                  onClick={(event) => visit(i, event.currentTarget)}
                  className={`route-row ${i === here ? 'is-current' : ''} ${i <= reached ? 'is-won' : ''} ${glows ? 'is-next' : ''}`}
                >
                  <span className="route-dot">
                    <Icon size={20} strokeWidth={2.5} aria-hidden />
                  </span>
                  <span className="route-row-title">{item.title}</span>
                  {glows && <span className="route-row-tap">{text.route.tap}</span>}
                </button>
                {i === here && (
                  <div className="route-row-body" aria-live="polite">
                    {count > 1 && <p className="route-count">{text.route.count(i + 1, count)}</p>}
                    {item.text && <p className="route-body">{item.text}</p>}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
        <Button className="route-leave" disabled={!open} aria-label={leaveLabel} onClick={onLeave}>
          <Flag size={18} strokeWidth={2.5} aria-hidden />
          {leaveLabel}
        </Button>
      </div>
    )

  return (
    <div className="flow-pad route-scene" data-stage={stage}>
      <RouteScenery />
      {step.intro && <p className="flow-prose route-intro">{step.intro}</p>}
      <div
        key={shown}
        className={`route-card flow-step-in ${walking ? 'is-walking' : ''}`}
        aria-live="polite"
      >
        {count > 1 && <p className="route-count">{text.route.count(shown + 1, count)}</p>}
        <h2 className="route-title">{stop.title}</h2>
        {stop.text && <p className="flow-prose route-body">{stop.text}</p>}
      </div>
      <div className="route-road" style={{ '--stops': count + 1 } as CSSProperties}>
        <svg className="route-path" viewBox="0 0 800 250" preserveAspectRatio="none" aria-hidden>
          <path d={path} className="route-edge" />
          <path d={path} className="route-dirt" />
          <path
            d={path}
            className="route-walked"
            pathLength={1}
            style={{ strokeDasharray: 1, strokeDashoffset: 1 - progress(here) }}
          />
        </svg>
        {step.stops.map((item, i) => {
          const glows = i === here + 1
          const Icon = STOP_ICONS[i % STOP_ICONS.length]
          return (
            <button
              key={i}
              type="button"
              disabled={i > reached + 1}
              aria-label={text.route.stop(i + 1, item.title)}
              aria-current={i === here ? 'step' : undefined}
              onClick={(event) => visit(i, event.currentTarget)}
              className={`route-node ${i === here ? 'is-current' : ''} ${i <= reached ? 'is-won' : ''} ${glows ? 'is-next' : ''}`}
              style={place(points[i])}
            >
              <Icon strokeWidth={2.5} aria-hidden />
              {glows && <span className="route-tag">{text.route.tap}</span>}
            </button>
          )
        })}
        <button
          type="button"
          disabled={!open}
          aria-label={leaveLabel}
          aria-disabled={going !== null}
          onClick={() => go(count, onLeave)}
          className={`route-node ${open && here === count - 1 ? 'is-next' : ''}`}
          style={place(points[count])}
        >
          <Trophy strokeWidth={2.5} aria-hidden />
          {open && here === count - 1 && <span className="route-tag">{leaveLabel}</span>}
        </button>
        <span className="route-me" style={place(points[going ?? here])}>
          <Hiker key={here} />
        </span>
      </div>
    </div>
  )
}

// ---- stamp: what really happened -------------------------------------------------

export const StepStamp = ({
  label,
  passedAssetId,
  visitedAssetId,
  courseName,
  live,
}: {
  label?: string | null
  passedAssetId?: string | null
  visitedAssetId?: string | null
  courseName: string
  live: boolean
}) => {
  const { sound } = useFlowGame()
  const [stamped, setStamped] = useState(0)
  const page = useRef<HTMLDivElement>(null)
  // A preview reads nothing: it shows the plain visit stamp.
  const status = useClosingStatus(live)
  const outcome = stampFor(status.data)
  const passed = outcome === 'passed'
  // The author's picture, unless it cannot be loaded: then the drawn stamp is the fallback.
  const pictureId = stampPictureId({ passedAssetId, visitedAssetId }, outcome)
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())
  const picture = pictureId && !broken.has(pictureId) ? pictureId : null
  const outcomeText = passed ? text.stamp.passed : text.stamp.visited
  return (
    <div className="flow-pad flex flex-col items-center gap-4">
      <div ref={page} className="passport-page">
        <p className="font-heading text-2xl font-extrabold">{text.stamp.passport}</p>
        <p className="text-sm font-bold text-ink-soft">{courseName}</p>
        {stamped > 0 && picture && (
          <div key={stamped} role="status" className="passport-stamp-picture">
            <img
              src={resolveImageUrl(`/assets/${picture}`)}
              alt={[label, outcomeText].filter(Boolean).join(' · ')}
              data-stamp="custom"
              onError={() => setBroken(new Set(broken).add(picture))}
            />
          </div>
        )}
        {stamped > 0 && !picture && (
          <p
            key={stamped}
            role="status"
            className={`passport-stamp ${passed ? 'text-leaf-dark' : 'text-coral-dark'}`}
          >
            {label && <span>{label}</span>}
            <span>{outcomeText}</span>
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
