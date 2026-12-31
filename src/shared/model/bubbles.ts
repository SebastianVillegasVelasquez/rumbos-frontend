// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).
import type { BubbleKind, Content } from './content.ts'

export type BubbleStatus = 'locked' | 'no_complete' | 'in_progress' | 'complete'

export type BubbleIcon =
  'question' | 'chest' | 'star' | 'flag' | 'book' | 'video' | 'trophy' | 'lock'

// What a student reads before entering a stop, and the name of the badge it leaves. All of it
// is the author's and optional: without a name, the badge takes the activity's.
export interface StopCard {
  mission?: string | null
  minutes?: number | null
  tip?: string | null
  badge?: string | null
}

export interface Bubble {
  id: string
  courseMapId: string
  // Absent on a backend that predates content bubbles: an activity bubble.
  kind?: BubbleKind
  // The Moodle cmid; null for a content bubble.
  activityId: number | null
  content?: Content | null
  x: number
  y: number
  icon: BubbleIcon | null
  status: BubbleStatus
  skinId: string | null
  sequence: number
  // What the student takes from this stop; absent on an older backend.
  lessonText?: string | null
  // Absent on an older backend.
  stop?: StopCard | null
  // Optimistic-concurrency counter; bumped by every content edit (not by
  // status-only updates, which are live demo data).
  version: number
  createdAt: string
  updatedAt: string
}

// What the canvas, the HUD and the overview actually read from a bubble. A
// draft Bubble and a published bubble both satisfy it, which is what lets one
// renderer serve editors and students.
export type RenderableBubble = Pick<
  Bubble,
  | 'id'
  | 'kind'
  | 'activityId'
  | 'content'
  | 'x'
  | 'y'
  | 'icon'
  | 'skinId'
  | 'sequence'
  | 'status'
  | 'lessonText'
  | 'stop'
> & {
  // Moodle says the student has been in it (embed mode); false or absent is not a proof.
  started?: boolean
  // False when Moodle does not track the activity's completion (embed mode,
  // completion "none"): it can never become complete, so it is neither "next"
  // nor part of the progress. Absent means tracked (the backend source).
  tracked?: boolean
}

export type BubbleCreate =
  | { activityId: number; x: number; y: number; icon?: BubbleIcon }
  | { kind: 'content'; content: Content; x: number; y: number; icon?: BubbleIcon }

// Partial update. x and y always travel together, and every field is non-null
// except icon/skinId, where null clears the override. `sequence` only
// changes through the bubble-order endpoint.
export type BubbleUpdate =
  | { x: number; y: number }
  | { icon: BubbleIcon | null }
  | { status: BubbleStatus }
  | { skinId: string | null }
  // Content bubbles only; guarded like every other content edit.
  | { content: Content }
  | { lessonText: string | null; stop: StopCard | null }

export interface ReorderBubblesInput {
  bubbleIds: string[]
}

export interface ReorderBubblesResult {
  bubbles: Bubble[]
}
