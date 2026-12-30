// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

export type MoodleStatus = 'live' | 'cached' | 'unavailable'

// 'restricted' (embed mode only): the activity exists and the user can see it,
// but a Moodle access restriction currently keeps them out.
export type Availability = 'available' | 'hidden' | 'restricted' | 'missing' | 'unknown'

export interface ResolvedBubble {
  bubbleId: string
  availability: Availability
  activity: Activity | null
}

export interface ResolvedCourseMap {
  moodleStatus: MoodleStatus
  bubbles: ResolvedBubble[]
}

export interface Activity {
  activityId: number
  name: string
  modname: string
  url: string
  sectionId: number
  sectionName: string
  sectionNumber: number
  hidden: boolean
  // True when placed on ANY map of the course, not just the current one.
  placed: boolean
  bubbleId: string | null
  placedInMapId: string | null
  // Embed mode, restricted activities: why the user cannot open it yet. Plain
  // text from Moodle, shown as a tooltip.
  availabilityInfo?: string | null
}
