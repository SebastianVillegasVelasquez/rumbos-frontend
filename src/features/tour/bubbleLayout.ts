import { useSyncExternalStore } from 'react'
import type { VisualState } from '../course-map/visualState.ts'

// Where the map's bubbles are on screen, for the guided tour to point at a real one. The map
// draws them on a canvas, so they are not elements: the map publishes their centres and sizes
// (in pixels from the corner of its own box) whenever it moves or zooms, and the tour reads them.

export interface BubbleSpot {
  id: string
  state: VisualState
  x: number
  y: number
  // Radius on screen, at the current zoom.
  r: number
}

export interface BubbleLayout {
  // The element the coordinates are relative to; null while there is no map.
  container: HTMLElement | null
  spots: readonly BubbleSpot[]
}

const EMPTY: BubbleLayout = { container: null, spots: [] }
let current: BubbleLayout = EMPTY
const listeners = new Set<() => void>()

export const publishBubbleLayout = (next: BubbleLayout) => {
  current = next
  listeners.forEach((listener) => listener())
}

export const clearBubbleLayout = () => publishBubbleLayout(EMPTY)

export const getBubbleLayout = (): BubbleLayout => current

export const useBubbleLayout = (): BubbleLayout =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => current
  )

// The spots that are fully inside the box, so the highlight never points at an edge.
export const visibleSpots = (
  spots: readonly BubbleSpot[],
  box: { width: number; height: number }
): BubbleSpot[] =>
  spots.filter(
    (spot) =>
      spot.x - spot.r >= 0 &&
      spot.y - spot.r >= 0 &&
      spot.x + spot.r <= box.width &&
      spot.y + spot.r <= box.height
  )

// The one to point at for a state: the first (the map is in course order) that is on screen.
export const pickSpot = (
  spots: readonly BubbleSpot[],
  box: { width: number; height: number },
  wanted: VisualState | 'any'
): BubbleSpot | null =>
  visibleSpots(spots, box).find((spot) =>
    wanted === 'any' ? spot.state !== 'missing' && spot.state !== 'unknown' : spot.state === wanted
  ) ?? null
