// What the suitcase draws: one object of the road, the same way wherever it is opened from.
export type KeepsakeKind =
  'video' | 'pdf' | 'html' | 'certificate' | 'activity' | 'exam' | 'stamp' | 'quiz' | 'lesson'

export interface Keepsake {
  key: string
  title: string
  kind: KeepsakeKind
  // Not kept yet: only its silhouette is shown.
  kept: boolean
  // What it says when it is touched; without it, touching it is the opener's business.
  note?: string
}
