import { resolveImageUrl } from '../../domains/assets/index.ts'
import {
  badgeNameOf,
  badgeOf,
  countsTowardProgress,
  getBubbleLayout,
  stopOrders,
} from '../../domains/course-map/index.ts'
import type { MapCanvasControls } from '../../domains/course-map/ui/index.ts'
import type { useEmbed } from '../../domains/embed/index.ts'
import { useStopVisit } from '../../domains/stops/index.ts'
import type { EntryLook, StopView } from '../../domains/stops/ui/index.ts'
import type { RefObject } from 'react'
import type { RenderableBubble as Bubble } from '../../shared/model/bubbles.ts'
import type { Activity, Availability } from '../../shared/model/moodle.ts'
import { NO_BUBBLES, type Level } from './useLevel.ts'

// The way into each stop of the level and back: what is said about it, and its badge.
export const useStops = ({
  level: {
    renderable,
    bubbles,
    moodle,
    activities,
    resolvedByBubbleId,
    moodleCourseId,
    getModname,
  },
  embed,
  live,
  free,
  previewing,
  controlsRef,
  getAvailability,
  nextName,
  onOpen,
  onNext,
}: {
  level: Level
  embed: ReturnType<typeof useEmbed>
  // A student's visit, whose badges are real.
  live: boolean
  // Nothing else holds the screen.
  free: boolean
  // An editor looking at the student view: nothing opens by itself.
  previewing: boolean
  controlsRef: RefObject<MapCanvasControls | null>
  getAvailability: (bubble: Bubble) => Availability | undefined
  // The stop "Continuar" goes to.
  nextName: string | null
  onOpen: (activity: Activity) => void
  // A badge went into the suitcase: the road goes on.
  onNext: () => void
}) => {
  const ready = !moodle.resolvedPending && !moodle.resolvedError
  const { visit, enter, start, close } = useStopVisit({
    courseId: moodleCourseId,
    bubbles: ready ? bubbles : NO_BUBBLES,
    live,
    free,
  })
  const activityOf = (bubble: Bubble): Activity | undefined =>
    resolvedByBubbleId.get(bubble.id)?.activity ??
    activities.find((item) => item.activityId === bubble.activityId)

  const bubble = visit ? bubbles.find((item) => item.id === visit.bubbleId) : undefined
  const activity = bubble && activityOf(bubble)
  const order = bubble ? (stopOrders(bubbles).get(bubble.id) ?? 1) : 1
  const counts = (item: Bubble) => countsTowardProgress(item, getAvailability(item), 'student')
  const stop: StopView | null =
    renderable && bubble && activity
      ? {
          name: activity.name,
          badgeName: badgeNameOf(bubble, activity.name),
          badge: badgeOf(bubble, order, getModname(bubble)),
          state:
            bubble.status === 'complete'
              ? 'done'
              : bubble.started || bubble.status === 'in_progress'
                ? 'started'
                : 'new',
          tracked: counts(bubble),
          mission: bubble.stop?.mission ?? null,
          minutes: bubble.stop?.minutes ?? null,
          tip: bubble.stop?.tip ?? null,
          lesson: bubble.lessonText ?? null,
          picture: { url: resolveImageUrl(renderable.imageUrl), x: bubble.x, y: bubble.y },
          remaining: bubbles.filter((item) => counts(item) && item.status !== 'complete').length,
          next: nextName,
          hasClose: embed !== null,
        }
      : null

  const look: EntryLook = order === 1 && stop?.state === 'new' ? 'book' : 'card'

  return {
    enter: (target: Bubble) => {
      if (activityOf(target)) enter(target)
    },
    // The stop on the screen, or null while there is only the map.
    current: visit && stop && { visit, stop, look },
    onStart: () => {
      start(!previewing)
      if (previewing && activity) onOpen(activity)
    },
    onOpen: () => {
      if (!activity) return
      onOpen(activity)
      // Outside Moodle nothing says when the activity closes.
      if (!embed) close()
    },
    onClose: close,
    onWon: () => {
      close()
      onNext()
    },
    camera: () => controlsRef.current,
    spotOf: (bubbleId: string) => {
      const { container, spots } = getBubbleLayout()
      const spot = spots.find((item) => item.id === bubbleId)
      if (!container || !spot) return null
      const box = container.getBoundingClientRect()
      return { x: box.left + spot.x, y: box.top + spot.y }
    },
  }
}

export type Stops = ReturnType<typeof useStops>
