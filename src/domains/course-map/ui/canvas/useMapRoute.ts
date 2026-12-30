import { useMemo } from 'react'
import type { MapCanvasProps } from '../types/course-props.types.ts'
import { toDesignSpace, type DesignSize } from '../../../../shared/coordinates.ts'
import { isContentBubble } from '../../../../shared/model/content.ts'
import {
  deriveVisualState,
  nextIncompleteSequence,
  type VisualState,
} from '../../domain/visualState.ts'
import { countsTowardProgress } from '../../domain/progress.ts'
import { walkedTrail } from '../../domain/trail.ts'

// The stops in order, how each looks, and the path that joins them.
export const useMapRoute = ({
  bubbles,
  mapMode,
  studentMap,
  view,
  getAvailability,
  designSize,
}: {
  designSize: DesignSize
  view: 'editor' | 'student'
} & Required<Pick<MapCanvasProps, 'bubbles' | 'mapMode' | 'studentMap'>> &
  Pick<MapCanvasProps, 'getAvailability'>) => {
  const nextSequence = useMemo(
    () =>
      nextIncompleteSequence(bubbles, (bubble) =>
        countsTowardProgress(bubble, getAvailability?.(bubble), view)
      ),
    [bubbles, getAvailability, view]
  )

  // Sequence order (not raw API order) is what the connector path and the
  // traveler dot follow.
  const sortedBubbles = useMemo(
    () => [...bubbles].sort((a, b) => a.sequence - b.sequence),
    [bubbles]
  )
  const sortedVisualStates = useMemo<VisualState[]>(
    () =>
      sortedBubbles.map((bubble) =>
        deriveVisualState({
          status: bubble.status,
          sequence: bubble.sequence,
          mode: mapMode,
          availability: getAvailability?.(bubble),
          view,
          tracked: bubble.tracked,
          informational: isContentBubble(bubble),
          nextIncompleteSequence: nextSequence,
        })
      ),
    [sortedBubbles, mapMode, getAvailability, view, nextSequence]
  )
  // A guided student map shows the walked trail and the next stop, nothing beyond.
  const shownBubbles = useMemo(() => {
    if (!studentMap || mapMode !== 'guided') return sortedBubbles
    const stateOf = new Map(sortedBubbles.map((bubble, i) => [bubble.id, sortedVisualStates[i]]))
    return walkedTrail(sortedBubbles, (bubble) => stateOf.get(bubble.id) ?? 'locked')
  }, [studentMap, mapMode, sortedBubbles, sortedVisualStates])
  // The path joins activities in order; content bubbles are information and sit
  // beside it.
  const pathIndexes = useMemo(() => {
    const shown = new Set(shownBubbles.map((bubble) => bubble.id))
    return sortedBubbles.flatMap((bubble, i) =>
      isContentBubble(bubble) || !shown.has(bubble.id) ? [] : [i]
    )
  }, [sortedBubbles, shownBubbles])
  const pathVisualStates = useMemo(
    () => pathIndexes.map((i) => sortedVisualStates[i]),
    [pathIndexes, sortedVisualStates]
  )
  const pathPoints = useMemo(
    () =>
      pathIndexes.flatMap((i) => {
        const p = toDesignSpace({ x: sortedBubbles[i].x, y: sortedBubbles[i].y }, designSize)
        return [p.x, p.y]
      }),
    [pathIndexes, sortedBubbles, designSize]
  )
  const visualStateById = useMemo(
    () => new Map(sortedBubbles.map((bubble, i) => [bubble.id, sortedVisualStates[i]])),
    [sortedBubbles, sortedVisualStates]
  )
  // The student map numbers its stops along the route and points at the next one.
  const orderById = useMemo(
    () =>
      new Map(
        sortedBubbles
          .filter((bubble) => !isContentBubble(bubble))
          .map((bubble, i) => [bubble.id, i + 1])
      ),
    [sortedBubbles]
  )
  const nextId = studentMap
    ? (sortedBubbles.find(
        (bubble) =>
          !isContentBubble(bubble) &&
          bubble.sequence === nextSequence &&
          visualStateById.get(bubble.id) !== 'locked' &&
          visualStateById.get(bubble.id) !== 'complete'
      )?.id ?? null)
    : null
  // The stretch of path that leads to it.
  const nextAt = pathIndexes.findIndex((i) => sortedBubbles[i].id === nextId)
  const nextSegment = nextAt > 0 ? pathPoints.slice((nextAt - 1) * 2, (nextAt + 1) * 2) : null
  return {
    sortedBubbles,
    sortedVisualStates,
    shownBubbles,
    visualStateById,
    orderById,
    nextId,
    pathVisualStates,
    pathPoints,
    nextSegment,
  }
}

export type MapRoute = ReturnType<typeof useMapRoute>
