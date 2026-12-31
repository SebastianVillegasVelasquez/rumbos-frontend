import type { StopBadge } from '../../course-map/index.ts'

// All that is said about a stop, on the way in and on the way out.
export interface StopView {
  name: string
  badgeName: string
  badge: StopBadge
  state: 'new' | 'started' | 'done'
  tracked: boolean
  mission: string | null
  minutes: number | null
  tip: string | null
  // What the student takes from it.
  lesson: string | null
  // The level's own picture, and the stop's place on it (0-1).
  picture: { url: string; x: number; y: number }
  // Badges of the level still to be won, not counting this stop's once it has it.
  remaining: number
  // The name of the stop that comes next, when there is one.
  next: string | null
  // The activity opens in a window of the host, which has a ✕.
  hasClose: boolean
}

// How the way in looks: the first stop of the road opens the notebook, the others are a postcard.
export type EntryLook = 'book' | 'card'

export interface Point {
  x: number
  y: number
}

// Where the map holds the stop, and what moves it.
export interface StopCamera {
  // Brings the stop near, to a place of the screen given as fractions of it.
  approach: (bubbleId: string, at: Point, zoom: number) => void
  // Back to where the student had the map.
  release: () => void
}
