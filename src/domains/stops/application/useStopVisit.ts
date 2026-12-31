import { useEffect, useReducer, useState } from 'react'
import { useHostOverlayOpen } from '../../../shared/hostOverlay.ts'
import type { RenderableBubble } from '../../../shared/model/bubbles.ts'
import { viewerStorage } from '../../../shared/viewerStorage.ts'
import { subscribeHostStateReceived, useEmbed } from '../../embed/index.ts'
import { useSeenBadges } from '../../suitcase/index.ts'
import { nextVisit } from '../domain/visit.ts'
import { readAwaiting, writeAwaiting } from '../infrastructure/awaiting.ts'

// The host saves the last of the activity while its window closes, so the first state can be
// from just before: ask once more before saying it is not complete.
const ASK_AGAIN_MS = 1_200
// After this the student gets the map back; the badge comes on another visit.
const GIVE_UP_MS = 9_000
// An activity that opened somewhere else (another tab), or was refused.
const NO_WINDOW_MS = 4_000

// The way into a stop and back. `live`: a student's visit, not an editor's look at it. `free`:
// nothing else holds the screen, so a badge left from another time may be celebrated.
export const useStopVisit = ({
  courseId,
  bubbles,
  live,
  free,
}: {
  courseId: number | null
  // With the host's own word on what is complete; none until it has arrived.
  bubbles: readonly RenderableBubble[]
  live: boolean
  free: boolean
}) => {
  const embed = useEmbed()
  const [visit, dispatch] = useReducer(nextVisit, null)
  const [awaiting, setAwaiting] = useState<readonly number[]>([])
  // The course is known once its map arrives.
  const [readFor, setReadFor] = useState<number | null>(null)
  if (courseId !== null && courseId !== readFor) {
    setReadFor(courseId)
    setAwaiting(readAwaiting(viewerStorage(), courseId))
  }
  const seen = useSeenBadges(
    live && embed?.role === 'student',
    visit !== null || awaiting.length > 0
  )
  const overlayOpen = useHostOverlayOpen()
  useEffect(() => dispatch({ type: 'overlay', open: overlayOpen }), [overlayOpen])

  const save = (cmids: readonly number[]) => {
    if (courseId !== null) writeAwaiting(viewerStorage(), courseId, cmids)
  }

  const bubble = visit ? (bubbles.find((item) => item.id === visit.bubbleId) ?? null) : null
  const cmid = bubble?.activityId ?? null
  const complete = bubble?.status === 'complete'
  const wasSeen = cmid !== null && seen.has(cmid)
  const kind = visit?.kind ?? null

  useEffect(() => {
    if ((kind === 'saving' || kind === 'half') && complete)
      dispatch({ type: 'complete', seen: wasSeen })
    // Read when the word arrives; a badge marked later is this same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, complete])

  const requestState = embed?.requestState
  useEffect(() => {
    if (kind !== 'saving' || !requestState) return
    let asked = false
    const ask = window.setTimeout(() => {
      asked = true
      requestState()
    }, ASK_AGAIN_MS)
    const giveUp = window.setTimeout(() => dispatch({ type: 'gave-up' }), GIVE_UP_MS)
    let settle = 0
    const unsubscribe = subscribeHostStateReceived(() => {
      // A completion in this same answer is told first (see the effect above).
      if (asked) settle = window.setTimeout(() => dispatch({ type: 'incomplete' }), 60)
    })
    return () => {
      window.clearTimeout(ask)
      window.clearTimeout(giveUp)
      window.clearTimeout(settle)
      unsubscribe()
    }
  }, [kind, requestState])

  useEffect(() => {
    if (kind !== 'going') return
    const end = () => dispatch({ type: 'gave-up' })
    const onHidden = () => document.hidden && end()
    const timer = window.setTimeout(end, NO_WINDOW_MS)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onHidden)
    }
  }, [kind])

  // The prize is on the screen: from here on it was shown.
  const { mark } = seen
  useEffect(() => {
    if (kind !== 'win' || cmid === null) return
    mark(cmid)
    save(awaiting.filter((item) => item !== cmid && !seen.has(item)))
    // Once per prize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, cmid])

  const pending =
    live && free && visit === null && seen.settled
      ? bubbles.find(
          (item) =>
            item.activityId !== null &&
            item.status === 'complete' &&
            awaiting.includes(item.activityId) &&
            !seen.has(item.activityId)
        )
      : undefined
  const pendingId = pending?.id
  useEffect(() => {
    if (pendingId !== undefined) dispatch({ type: 'pending', bubbleId: pendingId })
  }, [pendingId])

  return {
    visit,
    enter: (target: RenderableBubble) =>
      dispatch({
        type: 'enter',
        bubbleId: target.id,
        had: target.status === 'complete',
        tracked: target.tracked !== false,
      }),
    // `opens`: the activity opens for real, so its way back is worth waiting for.
    start: (opens: boolean) => {
      if (!opens) return dispatch({ type: 'close' })
      if (live && cmid !== null && !complete) {
        const next = [...awaiting.filter((item) => item !== cmid && !seen.has(item)), cmid]
        setAwaiting(next)
        save(next)
      }
      dispatch({ type: 'start' })
    },
    close: () => dispatch({ type: 'close' }),
  }
}

export type StopVisit = ReturnType<typeof useStopVisit>
