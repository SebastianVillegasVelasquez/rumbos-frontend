// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

export type PublicationStatus = 'never_published' | 'up_to_date' | 'unpublished_changes'

export interface PublicationBadge {
  status: PublicationStatus
  number: number | null
  publishedAt: string | null
}

export interface PublicationChanges {
  backgroundChanged: boolean
  titleChanged: boolean
  settingsChanged: boolean
  skinsChanged: boolean
  view3dChanged: boolean
  // Absent on a backend that predates audio.
  audioChanged?: boolean
  // Absent on a backend that predates content bubbles.
  contentChanged?: boolean
  bubblesAdded: number
  bubblesRemoved: number
  bubblesMoved: number
  bubblesRestyled: number
}

export interface PublicationState {
  status: PublicationStatus
  currentNumber: number | null
  currentPublishedAt: string | null
  currentNote: string | null
  draftHash: string
  changes: PublicationChanges | null
}

export interface PublishInput {
  draftHash: string
  note?: string
}

export interface PublicationSummary {
  number: number
  createdAt: string
  note: string | null
  title: string
  bubbleCount: number
}

export interface PublicationListResult {
  items: PublicationSummary[]
}
