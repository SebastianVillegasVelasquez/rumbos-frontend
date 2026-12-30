import { isSafeActivityUrl } from '../../domains/course-map/index.ts'
import { isContentBubble } from '../../shared/model/content.ts'
import type { RenderableBubble as Bubble } from '../../shared/model/bubbles.ts'
import type { ResolvedBubble } from '../../shared/model/moodle.ts'
import { es } from '../../i18n/es.ts'

// Student presentation only (MapCanvas forces this to null in edit mode):
// joins GET .../resolved against the map's own bubbles to decide whether a
// bubble can be opened: available/hidden/missing/unknown, as the backend says.
export const unavailableReason = (
  bubble: Bubble,
  moodle: { resolvedPending: boolean; resolvedError: boolean },
  resolved: ResolvedBubble | undefined,
  embedded: boolean
): string | null => {
  if (isContentBubble(bubble)) return null
  if (moodle.resolvedPending) return es.bubble.loadingActivity
  if (moodle.resolvedError) return es.bubble.activitiesUnavailable
  if (!resolved) return null
  if (resolved.availability === 'hidden') return es.bubble.hiddenTooltipStudent
  if (resolved.availability === 'missing') return es.bubble.unavailable
  if (resolved.availability === 'unknown') return null
  if (resolved.availability === 'restricted')
    return resolved.activity?.availabilityInfo?.trim() || es.bubble.restricted
  // Embedded, the host opens activities by cmid; there is no URL to check.
  if (!embedded && resolved.activity && !isSafeActivityUrl(resolved.activity.url))
    return es.bubble.cannotOpen
  return null
}
