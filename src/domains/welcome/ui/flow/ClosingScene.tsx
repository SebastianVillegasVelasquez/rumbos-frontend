import { esJourney } from '../../../../i18n/closingJourney.es.ts'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type Ref,
} from 'react'
import { Flag, Luggage, Trophy, X } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import type { WelcomeDocument, WelcomeStep } from '../../../../shared/model/welcome.ts'
import { finalPassed, type ClosingStatus } from '../../../assessment/index.ts'
import { GIFTS, ICONS, keepsakeKind, kindOf } from '../../domain/closingKinds.ts'
import { closingRoad, ROAD_BOX } from '../../domain/closingRoad.ts'
import { PassportStamp } from './PassportStamp.tsx'
import { isCertificateStep, type FlowEvent, type FlowState } from '../../../flow/index.ts'
import { bagSteps, isKeepsake, type SuitcaseView } from '../../../suitcase/index.ts'
import { LazySuitcaseScene } from '../../../suitcase/ui/index.ts'
import { burst, calm } from '../../../../fx/confetti.ts'
import { useFlowGame } from '../../application/game.ts'
import { stepperSegments } from '../../domain/stepperModel.ts'
import { KeepsakePopup } from './KeepsakePopup.tsx'
import { Hiker } from './RouteScenery.tsx'
import { useWalkTo, WALK_MS } from './useWalkTo.ts'

const text = es.flow
const words = esJourney

const REVEAL_MS = 1700

const TREES = [
  [40, 560, 1],
  [215, 505, 0.8],
  [285, 640, 1.1],
  [465, 535, 0.7],
  [720, 630, 1],
  [755, 490, 0.75],
  [950, 500, 0.9],
  [1160, 540, 1.1],
] as const

const Landscape = ({ road, lit }: { road: string; lit: Ref<SVGPathElement> }) => (
  <svg
    className="cv-land"
    viewBox={`0 0 ${ROAD_BOX.width} ${ROAD_BOX.height}`}
    preserveAspectRatio="none"
    aria-hidden
  >
    <g className="cv-cloud">
      <path d="M0 110q10-30 45-22 15-32 55-18 40-8 45 22 30 2 28 24H6q-20-2-6-6z" />
    </g>
    <g className="cv-cloud is-slow">
      <path d="M0 230q10-24 36-18 14-24 44-12 30-4 34 18 22 2 20 18H4z" />
    </g>
    <circle className="cv-sun" cx="110" cy="200" r="42" />
    <path
      className="cv-mountains"
      d="M0 450 150 330l90 75 150-135 160 150 130-90 170 120 140-150 210 160v220H0Z"
    />
    <path
      className="cv-snow"
      d="M390 270l-42 38 30-6 14 14 18-16 24 8zM990 300l-36 39 26-7 13 13 16-13 18 5z"
    />
    <path className="cv-hill" d="M0 480Q200 380 430 450T850 430T1200 440V680H0Z" />
    <path className="cv-meadow" d="M0 560Q250 480 560 560T1200 530V680H0Z" />
    <path className="cv-road-edge" d={road} />
    <path className="cv-road" d={road} />
    <path ref={lit} className="cv-road-lit" d={road} pathLength={1} />
    {TREES.map(([x, y, scale], i) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
        <g className="cv-tree" style={{ animationDelay: `${-i * 0.6}s` }}>
          <rect x="-4" y="-16" width="8" height="18" fill="#7a5233" />
          <path d="M0-78 26-38H12L32-12H-32l20-26h-14Z" fill={i % 2 ? '#2f7a50' : '#276b47'} />
        </g>
      </g>
    ))}
    <path className="cv-front" d="M0 640Q300 600 640 655T1200 625V680H0Z" />
  </svg>
)

// Walks the pin along the road to the current stop, lighting what is behind it.
const useWalk = (road: string, x: number) => {
  const lit = useRef<SVGPathElement>(null)
  const me = useRef<HTMLDivElement>(null)
  const at = useRef<number | null>(null)
  const [walking, setWalking] = useState(false)

  useEffect(() => {
    const path = lit.current
    if (!path || !me.current) return
    const length = path.getTotalLength()
    // The road only goes right, so the length at an x is found by halving.
    let low = 0
    let high = length
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2
      if (path.getPointAtLength(middle).x < x) low = middle
      else high = middle
    }
    const goal = low / length
    const from = at.current ?? goal
    const ms = calm() || Math.abs(goal - from) < 0.001 ? 0 : WALK_MS
    const start = performance.now()
    let frame = 0
    let furthest = goal
    const tick = (now: number) => {
      const k = ms ? Math.min(1, Math.max(0, (now - start) / ms)) : 1
      const share = from + (goal - from) * k * k * (3 - 2 * k)
      at.current = share
      furthest = Math.max(from, share)
      const point = path.getPointAtLength(share * length)
      me.current!.style.left = `${(point.x / ROAD_BOX.width) * 100}%`
      me.current!.style.top = `${(point.y / ROAD_BOX.height) * 100}%`
      path.style.strokeDashoffset = String(1 - (k === 1 ? goal : furthest))
      if (k < 1) frame = requestAnimationFrame(tick)
      else setWalking(false)
    }
    setWalking(ms > 0)
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [road, x])

  return { lit, me, walking }
}

interface ClosingSceneProps {
  state: FlowState
  steps: WelcomeStep[]
  dispatch: Dispatch<FlowEvent>
  certificates: ReadonlySet<number>
  // Everything the suitcase can hold, also what the road does not show yet.
  keepsakes: readonly WelcomeStep[]
  closingStatus: ClosingStatus | null
  documents: readonly WelcomeDocument[]
  title: string
  optional: boolean
  headingRef: Ref<HTMLHeadingElement>
  // The current step's own player.
  body: ReactNode
  // What the step is waiting for, and the recorded way past it.
  status: ReactNode
  onNext: () => void
  canNext: boolean
  nextLabel: string
  noteId: string
  // What the student has put in the suitcase, and the way to put one more.
  suitcase: SuitcaseView
  // What the passport of a stamp step prints, and whether it reads the student's result.
  passport: { courseName: string; live: boolean }
}

// The closing flow as a road home: one stop per step, the flag at the end. A stop
// opens its step in a sheet; keepsakes are put in the suitcase before walking on.
export const ClosingScene = ({
  state,
  steps,
  dispatch,
  certificates,
  keepsakes: offered,
  closingStatus,
  documents,
  title,
  optional,
  headingRef,
  body,
  status,
  onNext,
  canNext,
  nextLabel,
  noteId,
  suitcase,
  passport,
}: ClosingSceneProps) => {
  const index = state.index
  const step = steps[index]
  const segments = stepperSegments(state)
  const total = steps.length
  const kindOfStep = (item: WelcomeStep) => kindOf(item, isCertificateStep(item, certificates))
  const kinds = steps.map(kindOfStep)
  const kind = kinds[index]
  const keepsakes = offered.filter(isKeepsake)
  const { points, path } = closingRoad(total + 1)
  const { going, go } = useWalkTo(index)
  const { lit, me, walking } = useWalk(path, points[going ?? index][0])
  const leaving = going !== null
  const { reward } = useFlowGame()

  // The same rule as the map's suitcase.
  const inBag = new Set(
    bagSteps(
      keepsakes,
      suitcase.keys,
      new Set(steps.filter((_, i) => segments[i].done).map((item) => item.key)),
      finalPassed(closingStatus)
    ).map((item) => item.key)
  )
  const count = inBag.size

  // Which stop the sheet was opened for; it stays mounted once shown, so a video
  // or a document is not loaded again. A welcome step is read on the card.
  const [sheet, setSheet] = useState<{ key: string; view: 'reveal' | 'open' | 'shut' } | null>(null)
  const [bagOpen, setBagOpen] = useState(false)
  // The last look at the suitcase, before the goal.
  const [reviewing, setReviewing] = useState(false)
  // What was touched in the suitcase: a window over it, the road stays where it was.
  const [picked, setPicked] = useState<string | null>(null)
  const view = sheet?.key === step.key ? sheet.view : null
  const up = view === 'open' || view === 'reveal'
  const packing = bagOpen || reviewing
  // Something is in front of the road.
  const covered = up || packing

  const open = useCallback(() => {
    setBagOpen(false)
    setSheet({ key: step.key, view: 'open' })
  }, [step.key])

  // Arriving at a stop opens it: a new keepsake is unwrapped first.
  const arrived = useRef<string | null>(null)
  const unwrap = GIFTS.has(kind) && !segments[index].done
  useEffect(() => {
    if (walking || kind === 'welcome' || arrived.current === step.key) return
    const timer = window.setTimeout(
      () => {
        arrived.current = step.key
        setSheet({ key: step.key, view: unwrap && !calm() ? 'reveal' : 'open' })
      },
      // Let the walk begin before deciding that there is none.
      60
    )
    return () => window.clearTimeout(timer)
  }, [walking, kind, step.key, unwrap])

  useEffect(() => {
    if (view !== 'reveal') return
    const timer = window.setTimeout(() => setSheet({ key: step.key, view: 'open' }), REVEAL_MS)
    return () => window.clearTimeout(timer)
  }, [view, step.key])

  const closeSheet = useCallback(() => setSheet({ key: step.key, view: 'shut' }), [step.key])
  useEffect(() => {
    // The window over the suitcase closes itself first.
    if (picked !== null || (!up && !bagOpen && !reviewing)) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setBagOpen(false)
      setReviewing(false)
      if (up) closeSheet()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [up, bagOpen, reviewing, picked, closeSheet])

  const card = useRef<HTMLDivElement>(null)
  const wasUp = useRef(false)
  useEffect(() => {
    if (wasUp.current && !covered) card.current?.querySelector('button')?.focus()
    wasUp.current = covered
  }, [covered])

  const bag = useRef<HTMLButtonElement>(null)
  const keep = (from: HTMLElement) => {
    const target = bag.current
    closeSheet()
    suitcase.keep(step.key)
    if (!target) return
    reward(25, from)
    if (calm()) return
    const a = from.getBoundingClientRect()
    const b = target.getBoundingClientRect()
    const flier = document.createElement('i')
    flier.className = 'cv-flier'
    flier.style.left = `${a.left + a.width / 2 - 32}px`
    flier.style.top = `${a.top - 90}px`
    document.body.appendChild(flier)
    const dx = b.left + b.width / 2 - (a.left + a.width / 2)
    const dy = b.top + b.height / 2 - (a.top - 58)
    flier.animate(
      [
        { transform: 'scale(1)' },
        { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 60}px) rotate(-20deg) scale(1.4)` },
        { transform: `translate(${dx}px, ${dy}px) rotate(30deg) scale(.3)` },
      ],
      { duration: 900, easing: 'ease-in-out' }
    ).onfinish = () => {
      flier.remove()
      burst(target)
    }
  }

  const Icon = ICONS[kind]
  const number = keepsakes.findIndex((item) => item.key === step.key)
  const kicker =
    number >= 0
      ? words.keepsake(number + 1, keepsakes.length)
      : index === 0
        ? words.start
        : words.stop(index + 1, total)
  const toSave = GIFTS.has(kind) && !inBag.has(step.key)
  // These have no button to save them: walking on puts them in the suitcase.
  const pack = () => {
    if ((kind === 'stamp' || kind === 'quiz') && !inBag.has(step.key)) suitcase.keep(step.key)
  }
  const goal = total
  const nextStop = index + 1

  // The sheet shuts, the traveller walks, and then the step changes.
  const walkOn = (to: number, arrive: () => void) => {
    if (up) closeSheet()
    setBagOpen(false)
    setReviewing(false)
    go(to, arrive)
  }
  const visit = (to: number) => {
    arrived.current = null
    walkOn(to, () => dispatch({ type: 'goto', index: to }))
  }

  // Walking on to the goal is not one step more: the suitcase is shown first, with everything
  // gathered, and the traveller reaches the flag from there.
  const toGoal = nextStop === goal && keepsakes.length > 0
  const reviewFirst = () => {
    if (up) closeSheet()
    setBagOpen(false)
    setReviewing(true)
  }
  const advance = () => {
    if (canNext) pack()
    if (toGoal && canNext) reviewFirst()
    else onNext()
  }
  const nextProps = {
    'aria-label': nextLabel,
    'aria-disabled': !canNext || leaving,
    'aria-describedby': canNext ? undefined : noteId,
    onClick: () => {
      if (!canNext || toGoal) return advance()
      pack()
      walkOn(nextStop, onNext)
    },
  }
  const finish = () => {
    setReviewing(false)
    walkOn(goal, onNext)
  }
  const closeBag = () => {
    setBagOpen(false)
    setReviewing(false)
  }
  const place = ([x, y]: [number, number]) => ({
    left: `${(x / ROAD_BOX.width) * 100}%`,
    top: `${(y / ROAD_BOX.height) * 100}%`,
  })

  return (
    <div
      className={`cv ${walking || leaving ? 'is-walking' : ''}`}
      style={{ '--nodes': total + 1 } as CSSProperties}
    >
      <Landscape road={path} lit={lit} />

      <div className="cv-top" inert={covered} aria-hidden={covered || undefined}>
        <span className="cv-chip">{words.chip}</span>
        {keepsakes.length > 0 && (
          <button
            ref={bag}
            type="button"
            className="cv-bag"
            aria-label={words.bag(count, keepsakes.length)}
            aria-expanded={bagOpen}
            onClick={() => setBagOpen((value) => !value)}
          >
            <Luggage size={22} strokeWidth={2.5} aria-hidden />
            <span aria-hidden>
              {count}/{keepsakes.length}
            </span>
          </button>
        )}
      </div>

      <div
        key={step.key}
        ref={card}
        className="cv-card"
        inert={covered}
        aria-hidden={covered || undefined}
      >
        <small>{kicker}</small>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="flow-title font-heading font-extrabold outline-none"
        >
          {title}
          {optional && (
            <span className="ml-2 align-middle text-sm font-bold text-ink-soft">
              ({text.optionalTag})
            </span>
          )}
        </h1>
        {kind === 'welcome' ? body : <p>{words.about[kind]}</p>}
        {kind !== 'welcome' && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant={toSave ? 'secondary' : 'surface'} onClick={open}>
              <Icon size={18} strokeWidth={2.5} aria-hidden />
              {words.open[kind]}
            </Button>
          </div>
        )}
        {!up && status}
      </div>

      <ol
        aria-label={text.closingProgress}
        className="cv-stops"
        inert={covered}
        aria-hidden={covered || undefined}
      >
        {segments.map((segment) => {
          const StopIcon = ICONS[kinds[segment.index]]
          const next = segment.index === nextStop
          return (
            <li key={segment.key}>
              <button
                type="button"
                data-kind={segment.kind}
                className={`cv-stop ${segment.done ? 'is-won' : ''} ${segment.kind === 'current' ? 'is-current' : ''} ${next ? (canNext ? 'is-next' : 'is-waiting') : ''}`}
                style={place(points[segment.index])}
                aria-current={segment.kind === 'current' ? 'step' : undefined}
                {...(next
                  ? nextProps
                  : {
                      disabled: !segment.reachable,
                      'aria-label': text.dot(
                        segment.index + 1,
                        steps[segment.index].title,
                        segment.kind,
                        segment.done
                      ),
                      'aria-disabled': leaving,
                      onClick: () => {
                        if (segment.index !== index) visit(segment.index)
                        else if (kind !== 'welcome') open()
                      },
                    })}
              >
                <StopIcon strokeWidth={2.5} aria-hidden />
                {next && <span className="cv-tag">{nextLabel}</span>}
              </button>
            </li>
          )
        })}
        <li>
          <button
            type="button"
            className={`cv-stop is-end ${nextStop === goal ? (canNext ? 'is-next' : 'is-waiting') : ''}`}
            style={place(points[goal])}
            {...(nextStop === goal ? nextProps : { disabled: true, 'aria-label': text.goal })}
          >
            {keepsakes.length > 0 && count === keepsakes.length ? (
              <Trophy strokeWidth={2.5} aria-hidden />
            ) : (
              <Flag strokeWidth={2.5} aria-hidden />
            )}
            {nextStop === goal && <span className="cv-tag">{nextLabel}</span>}
          </button>
        </li>
      </ol>

      <div ref={me} className="cv-me" aria-hidden>
        <Hiker />
      </div>

      {packing && (
        <div className="case-scene cv-case" role="group" aria-label={words.bagTitle}>
          <LazySuitcaseScene
            title={reviewing ? words.reviewTitle : words.bagTitle}
            subtitle={reviewing ? words.reviewCount(count, keepsakes.length) : undefined}
            empty={words.bagEmpty}
            items={keepsakes.map((item) => ({
              key: item.key,
              title: item.title,
              kind: keepsakeKind(kindOfStep(item)),
              kept: inBag.has(item.key),
            }))}
            onPick={setPicked}
            onClose={closeBag}
            actions={
              reviewing && (
                <>
                  <Button variant="secondary" autoFocus onClick={finish}>
                    <Flag size={18} strokeWidth={2.5} aria-hidden />
                    {words.reviewFinish}
                  </Button>
                  <Button variant="surface" onClick={closeBag}>
                    {words.reviewBack}
                  </Button>
                </>
              )
            }
          />
        </div>
      )}

      <KeepsakePopup
        step={(packing && keepsakes.find((item) => item.key === picked)) || null}
        onClose={() => setPicked(null)}
        documents={documents}
        certificates={certificates}
        courseName={passport.courseName}
        status={closingStatus}
        live={passport.live}
      />

      {up && step.type === 'stamp' && (
        <PassportStamp
          key={`passport-${step.key}`}
          step={step}
          title={title}
          {...passport}
          nextLabel={nextLabel}
          canNext={canNext}
          noteId={noteId}
          status={status}
          onNext={advance}
          closeLabel={words.close}
          onClose={closeSheet}
        />
      )}

      {up && kind !== 'welcome' && step.type !== 'stamp' && (
        <div className="cv-veil">
          {view === 'reveal' ? (
            <button type="button" className="cv-reveal" autoFocus onClick={open}>
              <span className="cv-rays" aria-hidden />
              <Icon className="cv-gift" strokeWidth={1.8} aria-hidden />
              <b>{title}</b>
              <span>{words.tap}</span>
            </button>
          ) : (
            <div className="cv-sheet" role="group" aria-label={title}>
              <header>
                <h2 className="font-heading font-extrabold">{title}</h2>
                <Button
                  variant="surface"
                  size="sm"
                  dense
                  autoFocus
                  aria-label={words.close}
                  onClick={closeSheet}
                >
                  <X size={18} strokeWidth={3} aria-hidden />
                </Button>
              </header>
              <div className="flow-card-scroll">
                <div className="flow-scene-body flex flex-col">{body}</div>
              </div>
              <footer>
                {status}
                {toSave && canNext ? (
                  <Button variant="secondary" onClick={(event) => keep(event.currentTarget)}>
                    <Luggage size={18} strokeWidth={2.5} aria-hidden />
                    {words.save}
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    aria-disabled={!canNext}
                    aria-describedby={canNext ? undefined : noteId}
                    className={canNext ? '' : 'flow-next-waiting'}
                    onClick={advance}
                  >
                    {nextLabel}
                  </Button>
                )}
              </footer>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
