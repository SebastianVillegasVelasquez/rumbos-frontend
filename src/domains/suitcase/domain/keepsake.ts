// What the suitcase draws: one object of the road, the same way wherever it is opened from.
export type KeepsakeKind =
  'video' | 'pdf' | 'html' | 'certificate' | 'activity' | 'exam' | 'stamp' | 'quiz' | 'badge'

export interface BadgeLook {
  // The drawing inside, or null for a question mark.
  icon: string | null
  tone: string
  // The stop's place on the route, from 1.
  order: number
}

export interface Keepsake {
  key: string
  title: string
  kind: KeepsakeKind
  // Not kept yet: only its silhouette is shown.
  kept: boolean
  // The badge of a stop: how it looks, the stop's own name and what it taught.
  badge?: BadgeLook & { stop: string; lesson: string | null }
}
