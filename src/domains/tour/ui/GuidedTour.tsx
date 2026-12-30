import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import { FALLBACK_SKIN } from '../../../features/course-map/resolveSkin.ts'
import type { VisualState } from '../../../features/course-map/visualState.ts'
import { useHostOverlayOpen } from '../../../shared/hostOverlay.ts'
import { setCoachTarget } from '../../../shared/hud/coachTarget.ts'
import { HUD_MENU_BUTTON_ID, focusHudControl } from '../../../shared/hud/ids.ts'
import { GAP, GUTTER, TOUCH_TARGET } from '../../../shared/hud/metrics.ts'
import {
  getBubbleLayout,
  pickSpot,
  useBubbleLayout,
} from '../../../features/course-map/bubbleLayout.ts'
import { placeCard, type Rect } from '../domain/cardPlacement.ts'
import { setTourControl, useTourRequests } from '../application/tourControl.ts'
import { rememberTour, shouldShowTour, type TourMemory } from '../infrastructure/tourMemory.ts'
import {
  buildTourSteps,
  initialTourState,
  tourReducer,
  type TourContext,
  type TourStep,
} from '../domain/tourModel.ts'

interface GuidedTourProps {
  // The student is looking at their map for real (not an editor's preview, no content bubble
  // open): the first time, the tour starts by itself.
  eligible: boolean
  // Something else has the screen (Misiones, a card of the closing): the tour waits.
  hidden: boolean
  // What this map offers, from the HUD.
  controls: Omit<TourContext, 'bubbleStates'>
  memory: TourMemory
  reportDone: (version: number) => void
  stageRef: RefObject<HTMLElement | null>
}

const CARD_WIDTH = 380
const PAD = 6

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height)

// Where a button of the map is, relative to the stage; null while it is not on screen.
const buttonRect = (root: HTMLElement, id: string): Rect | null => {
  const rect = root.querySelector<HTMLElement>(`[data-tour="${id}"]`)?.getBoundingClientRect()
  if (!rect || rect.width <= 0 || rect.height <= 0) return null
  const box = root.getBoundingClientRect()
  return {
    left: rect.left - box.left,
    top: rect.top - box.top,
    width: rect.width,
    height: rect.height,
  }
}

// One of the states drawn as the map draws it, for a step that has no real bubble to point at.
const Swatch = ({ state }: { state: 'locked' | 'inProgress' | 'complete' }) => (
  <svg
    width="44"
    height="44"
    viewBox="0 0 44 44"
    role="img"
    aria-label={es.tour.example(es.tour.states[state])}
    className="shrink-0"
  >
    <circle
      cx="22"
      cy="22"
      r="19"
      fill={FALLBACK_SKIN.palette[state].fill}
      stroke="white"
      strokeWidth="3"
    />
  </svg>
)

// The first-run guide: one step per button, then the bubbles, then what to do. A non-modal
// dialog, like the guide it replaces: the card traps the keyboard, Escape or "Omitir" end it,
// and the map underneath is left alone so pinching and dragging still work. The highlight
// is a hole in a dark layer that follows the element it points at.
export const GuidedTour = ({
  eligible,
  hidden,
  controls,
  memory,
  reportDone,
  stageRef,
}: GuidedTourProps) => {
  const requests = useTourRequests()
  const seenRequests = useRef(requests)
  const decided = useRef(false)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState<TourStep[]>([])
  const [state, dispatch] = useReducer(
    (current: typeof initialTourState, action: Parameters<typeof tourReducer>[1]) =>
      tourReducer(current, action, steps.length),
    initialTourState
  )
  const overlayOpen = useHostOverlayOpen()
  const returnFocusTo = useRef<Element | null>(null)

  const start = () => {
    const states = new Set<VisualState>(getBubbleLayout().spots.map((spot) => spot.state))
    setSteps(buildTourSteps({ ...controls, bubbleStates: states }))
    dispatch({ type: 'restart' })
    returnFocusTo.current = document.activeElement
    setRunning(true)
  }

  // The first time: decided once, when the screen is the student's own.
  useEffect(() => {
    if (decided.current || !eligible) return
    decided.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a prop turning true starts the tour
    if (shouldShowTour(memory)) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible])

  // "Ver el recorrido": from the start, whenever it is asked for.
  useEffect(() => {
    if (requests === seenRequests.current) return
    seenRequests.current = requests
    decided.current = true
    start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests])

  useEffect(() => {
    if (!state.finished || !running) return
    rememberTour(memory, reportDone)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the tour ended: put the screen back
    setRunning(false)
    setCoachTarget(null)
    // Back to where the focus was; when that is gone (or was nowhere), to the menu button. The
    // buttons are inert until the tour has let go of them, so it waits for that.
    const target = returnFocusTo.current
    const restore = () => {
      if (target instanceof HTMLElement && target !== document.body && target.isConnected) {
        target.focus()
        if (document.activeElement === target) return
      }
      focusHudControl(HUD_MENU_BUTTON_ID)
    }
    requestAnimationFrame(() => requestAnimationFrame(restore))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.finished])

  const visible = running && !state.finished && !overlayOpen && !hidden && steps.length > 0
  const step = steps[Math.min(state.index, steps.length - 1)]

  // Tell the groups of buttons which one to unfold, and that the tour is on.
  useEffect(() => {
    setTourControl({ running: visible, fan: visible && step ? step.fan : null })
    return () => setTourControl({ running: false, fan: null })
  }, [visible, step])

  // The music disc keeps its pill quiet while the step that explains it is on.
  useEffect(() => {
    setCoachTarget(visible && step?.id === 'music' ? 'audio' : null)
    return () => setCoachTarget(null)
  }, [visible, step])

  const onBack = useCallback(() => dispatch({ type: 'back' }), [])
  const onNext = useCallback(() => dispatch({ type: 'next' }), [])
  const onEnd = useCallback(() => dispatch({ type: 'end' }), [])

  if (!visible || !step) return null
  return (
    <TourCard
      step={step}
      index={state.index}
      total={steps.length}
      direction={state.direction}
      stageRef={stageRef}
      onBack={onBack}
      onNext={onNext}
      onEnd={onEnd}
    />
  )
}

interface TourCardProps {
  step: TourStep
  index: number
  total: number
  direction: 1 | -1
  stageRef: RefObject<HTMLElement | null>
  onBack: () => void
  onNext: () => void
  onEnd: () => void
}

const TourCard = ({
  step,
  index,
  total,
  direction,
  stageRef,
  onBack,
  onNext,
  onEnd,
}: TourCardProps) => {
  const layout = useBubbleLayout()
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState({ width: 0, height: 0 })
  const [target, setTarget] = useState<Rect | null>(null)
  const [cardHeight, setCardHeight] = useState(200)
  const isLast = index === total - 1
  const text = es.tour.steps[step.id]

  // The real bubble this step points at, when one of that state is on screen.
  const stateWanted = step.bubbleState
  const spot = useMemo(() => {
    if (!stateWanted || !layout.container) return null
    const box = layout.container.getBoundingClientRect()
    return pickSpot(layout.spots, { width: box.width, height: box.height }, stateWanted)
  }, [stateWanted, layout])
  const swatch: 'locked' | 'inProgress' | 'complete' | null =
    stateWanted && stateWanted !== 'any' && !spot ? stateWanted : null

  // Follows the element it points at: a control, or a bubble of the map. Measured every frame
  // (a handful of rectangles) so a resize, a scroll, a zoom or the groups unfolding are all
  // covered without listening to each.
  useEffect(() => {
    let frame = 0
    const measure = () => {
      const root = stageRef.current
      if (root) {
        const box = root.getBoundingClientRect()
        setStage((previous) =>
          previous.width === box.width && previous.height === box.height
            ? previous
            : { width: box.width, height: box.height }
        )
        let next: Rect | null = null
        if (step.part === 'buttons' || step.id === 'next') {
          next = buttonRect(root, step.id)
        } else if (spot && layout.container) {
          const from = layout.container.getBoundingClientRect()
          next = {
            left: from.left - box.left + spot.x - spot.r,
            top: from.top - box.top + spot.y - spot.r,
            width: spot.r * 2,
            height: spot.r * 2,
          }
        }
        setTarget((previous) => (sameRect(previous, next) ? previous : next))
      }
      frame = requestAnimationFrame(measure)
    }
    frame = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(frame)
  }, [step, spot, layout.container, stageRef])

  // A control that is not on this screen after all: go on to the next step, or back, without
  // a gap in the tour. Waits a moment for the group to unfold before deciding.
  const missing = (step.part === 'buttons' || step.id === 'next') && target === null
  useEffect(() => {
    if (!missing) return
    const timer = window.setTimeout(() => {
      // Not measured yet is not the same as not there: a slow device may not have drawn a
      // frame in this time, and the step must not be skipped for that.
      const root = stageRef.current
      if (root && buttonRect(root, step.id)) return
      if (direction === 1) onNext()
      else onBack()
    }, 400)
    return () => window.clearTimeout(timer)
  }, [missing, direction, onNext, onBack, step.id, stageRef])

  useEffect(() => {
    nextRef.current?.focus()
  }, [index])

  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    const observer = new ResizeObserver(() => setCardHeight(card.getBoundingClientRect().height))
    observer.observe(card)
    return () => observer.disconnect()
  }, [])

  const cardWidth = Math.max(220, Math.min(CARD_WIDTH, stage.width - 2 * GUTTER))
  const hole: Rect | null = target && {
    left: target.left - PAD,
    top: target.top - PAD,
    width: target.width + 2 * PAD,
    height: target.height + 2 * PAD,
  }
  const place = placeCard({
    stage,
    card: { width: cardWidth, height: cardHeight },
    target: hole,
    gutter: GUTTER,
    gap: GAP + 4,
    reservedBottom: hole ? 0 : TOUCH_TARGET + GAP,
    side: step.fan === 'menu' ? 'right' : step.fan === 'tools' ? 'left' : undefined,
  })

  // The keyboard stays on the card: Tab goes round its buttons, Escape ends the tour.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onEnd()
      return
    }
    if (event.key !== 'Tab') return
    const buttons = Array.from(cardRef.current?.querySelectorAll<HTMLElement>('button') ?? [])
    if (buttons.length === 0) return
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    } else if (!cardRef.current?.contains(document.activeElement)) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <>
      {/* The dark layer: a hole around what is pointed at, or all of it when nothing is. */}
      <div
        aria-hidden
        data-testid="tour-spotlight"
        className="pointer-events-none absolute z-[70]"
        style={
          hole
            ? {
                left: hole.left,
                top: hole.top,
                width: hole.width,
                height: hole.height,
                borderRadius: step.part === 'bubbles' ? '9999px' : 12,
                boxShadow:
                  '0 0 0 9999px rgba(8, 16, 36, 0.74), 0 0 0 3px #ffffff, 0 0 0 6px #12284a',
              }
            : { inset: 0, background: 'rgba(8, 16, 36, 0.74)' }
        }
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={es.tour.label}
        aria-describedby="tour-title tour-body"
        data-testid="guided-tour"
        onKeyDown={onKeyDown}
        className="pointer-events-auto absolute z-[80] rounded-lg border-strong bg-surface p-4 text-ink shadow-md"
        style={{ left: place.left, top: place.top, width: cardWidth }}
      >
        <p className="text-sm font-bold uppercase tracking-wide text-ink-soft">
          {es.tour.progress(index + 1, total)}
        </p>
        <h2 id="tour-title" className="font-heading text-xl font-extrabold leading-snug">
          {text.title}
        </h2>
        <div className="mt-2 flex items-start gap-3">
          {swatch && <Swatch state={swatch} />}
          <p id="tour-body" className="text-base font-semibold leading-relaxed text-ink">
            {text.body}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Button variant="surface" dense size="sm" onClick={onEnd}>
            {es.tour.skip}
          </Button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <Button variant="surface" dense size="sm" onClick={onBack}>
                {es.tour.back}
              </Button>
            )}
            <Button ref={nextRef} size="sm" onClick={onNext}>
              {isLast ? es.tour.done : es.tour.next}
            </Button>
          </div>
        </div>
        {/* Read out on every step after the first (the first is read as the dialog opens). */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {index > 0 ? `${es.tour.progress(index + 1, total)}. ${text.title}. ${text.body}` : ''}
        </div>
      </div>
    </>
  )
}
