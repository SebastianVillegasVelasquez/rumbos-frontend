import '../../../styles/stops.css'
import { useEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { es } from '../../../i18n/es.ts'
import type { Visit } from '../domain/visit.ts'
import { isCalm } from './motion.ts'
import { StopAgain, StopHalf, StopWin } from './StopResult.tsx'
import { StopEntry } from './StopEntry.tsx'
import type { EntryLook, Point, StopCamera, StopView } from './types.ts'

// The circle covers the map before the activity opens over it.
const IRIS_MS = 520
const NARROW_PX = 760
// The card and its margin, to centre the stop in what is left beside it.
const CARD_PX = 436

// Where the stop is left on the screen while something is said about it.
const placeFor = (near: 'entry' | 'back', look: EntryLook, cardLeft: boolean): Point => {
  const narrow = window.innerWidth <= NARROW_PX
  if (near === 'back') return { x: 0.5, y: 0.42 }
  if (look === 'book') return { x: 0.5, y: 0.5 }
  if (narrow) return { x: 0.5, y: 0.12 }
  const x = Math.max(0.2, (window.innerWidth - CARD_PX) / 2 / window.innerWidth)
  return { x: cardLeft ? 1 - x : x, y: 0.55 }
}

// Everything between touching a stop and being back on the map.
const StopVisitScreen = ({
  visit,
  stop,
  look,
  cornerTaken,
  camera,
  spotOf,
  suitcaseId,
  onStart,
  onOpen,
  onClose,
  onWon,
}: {
  visit: Visit
  stop: StopView
  look: EntryLook
  cornerTaken: boolean
  // Null in 3D, where the world keeps its own camera.
  camera: () => StopCamera | null
  // Where the stop is on the screen, or null when the map does not say.
  spotOf: (bubbleId: string) => Point | null
  suitcaseId: string
  // The way in: `onStart` when the button is pressed, `onOpen` once the map is covered.
  onStart: () => void
  onOpen: () => void
  onClose: () => void
  // The badge is in the suitcase.
  onWon: () => void
}) => {
  const { kind, bubbleId } = visit
  // The map cannot be pulled past its edge: the card goes to the side the stop is not on.
  const cardLeft = stop.picture.x > 0.55
  const originOf = () => spotOf(bubbleId) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }

  const cameraRef = useRef(camera)
  const openRef = useRef(onOpen)
  useEffect(() => {
    cameraRef.current = camera
    openRef.current = onOpen
  })
  // Near the stop for as long as the visit lasts; the window of the activity hides the map.
  const near = kind === 'entry' ? 'entry' : kind === 'going' || kind === 'inside' ? null : 'back'
  useEffect(() => {
    if (near === null) return
    const zoom = window.innerWidth <= NARROW_PX ? 1.35 : 1.75
    cameraRef.current()?.approach(bubbleId, placeFor(near, look, cardLeft), zoom)
  }, [near, bubbleId, look, cardLeft])
  useEffect(() => () => cameraRef.current()?.release(), [])

  const irisRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (kind !== 'going') return
    if (isCalm()) return openRef.current()
    const timer = window.setTimeout(() => openRef.current(), IRIS_MS)
    return () => window.clearTimeout(timer)
  }, [kind])
  useEffect(() => {
    const iris = irisRef.current
    if (kind !== 'going' || !iris) return
    const { x, y } = originOf()
    iris.style.setProperty('--x', `${x}px`)
    iris.style.setProperty('--y', `${y}px`)
    // Measured once, when it starts to grow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind])

  switch (kind) {
    case 'entry':
      return (
        <StopEntry
          stop={stop}
          look={look}
          left={cardLeft}
          cornerTaken={cornerTaken}
          onStart={onStart}
          onClose={onClose}
        />
      )
    case 'going':
      return createPortal(
        <div
          ref={irisRef}
          role="status"
          className="stop-iris"
          style={{ '--iris-ms': `${IRIS_MS}ms` } as CSSProperties}
        >
          {es.stops.opening(stop.name)}
        </div>,
        document.body
      )
    case 'inside':
      return null
    case 'saving':
      return createPortal(
        <p role="status" className="stop-saving">
          <i aria-hidden />
          {es.stops.saving}
        </p>,
        document.body
      )
    case 'win':
      return (
        <StopWin
          key={bubbleId}
          stop={stop}
          originOf={originOf}
          suitcaseId={suitcaseId}
          onPacking={() => camera()?.release()}
          onDone={onWon}
        />
      )
    case 'half':
      return <StopHalf stop={stop} onResume={onStart} onClose={onClose} />
    case 'again':
      return <StopAgain stop={stop} onClose={onClose} />
  }
}

export default StopVisitScreen
