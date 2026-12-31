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
  // The activity opens in a window of the host, which has a ✕.
  hasClose: boolean
}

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
