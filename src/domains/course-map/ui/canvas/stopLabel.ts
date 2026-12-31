import { es } from '../../../../i18n/es.ts'
import type { VisualState } from '../../domain/visualState.ts'

export interface StopWords {
  // Its place on the route; none for a content bubble.
  order: number | undefined
  name: string | undefined
  state: VisualState
  isNext: boolean
  informational: boolean
  // Why it cannot be opened, or null.
  reason: string | null
}

// What a screen reader says of a stop: the number and the name on the map, and its state.
// An activity the student must not be told about never carries its real name.
export const stopLabel = ({ order, name, state, isNext, informational, reason }: StopWords) => {
  const { quests, canvas } = es
  const called = state === 'teaser' ? quests.upcomingName : name?.trim() || quests.unknownName
  if (informational) return canvas.infoStop(called)
  const status = isNext
    ? quests.status.next
    : state === 'teaser'
      ? quests.status.upcoming
      : quests.status[state]
  const said = canvas.stop(order, called, status)
  return reason ? `${said}. ${reason}` : said
}
