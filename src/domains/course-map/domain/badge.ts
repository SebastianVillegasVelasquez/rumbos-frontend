import type { RenderableBubble } from '../../../shared/model/bubbles.ts'
import { isContentBubble } from '../../../shared/model/content.ts'
import { defaultIconForModname, ICON_DATA_URIS_LIGHT } from './icons.ts'

// Every badge has the same frame: only its icon (the stop's) and its colour change.
const TONES = ['#3b4592', '#b5432f', '#1f6b4f', '#256466', '#7a3e8e'] as const

export interface StopBadge {
  // The drawing, or null for a stop that shows a question mark.
  icon: string | null
  tone: string
  // The stop's place on the route, from 1.
  order: number
}

// The place of each stop on the route: content is information, not a stop.
export const stopOrders = (bubbles: readonly RenderableBubble[]): ReadonlyMap<string, number> =>
  new Map(
    [...bubbles]
      .filter((bubble) => !isContentBubble(bubble))
      .sort((a, b) => a.sequence - b.sequence)
      .map((bubble, i) => [bubble.id, i + 1])
  )

export const badgeOf = (
  bubble: RenderableBubble,
  order: number,
  modname: string | undefined
): StopBadge => ({
  icon: ICON_DATA_URIS_LIGHT[bubble.icon ?? defaultIconForModname(modname ?? '')] ?? null,
  tone: TONES[(order - 1) % TONES.length],
  order,
})

// The author's name for it, or else the activity's own.
export const badgeNameOf = (bubble: RenderableBubble, activityName: string): string =>
  bubble.stop?.badge || activityName
