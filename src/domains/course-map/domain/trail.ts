import type { RenderableBubble } from '../../../shared/model/bubbles.ts'
import { isContentBubble } from '../../../shared/model/content.ts'
import type { VisualState } from './visualState.ts'

// The guided map a student sees: what they have walked plus the next stop.
// Everything further along stays off the map. `stops` come in sequence order.
export const walkedTrail = <T extends RenderableBubble>(
  stops: readonly T[],
  stateOf: (stop: T) => VisualState
): T[] => {
  const next = stops.findIndex((stop) => {
    if (isContentBubble(stop)) return false
    const state = stateOf(stop)
    return state !== 'complete' && state !== 'untracked' && state !== 'missing'
  })
  if (next === -1) return [...stops]
  return stops.filter((stop, i) => {
    if (i <= next) return true
    const state = stateOf(stop)
    return state === 'complete' || state === 'inProgress'
  })
}
