// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).
import type { Warning } from './api.ts'
import type {
  MapAssessments,
  MapCongratulations,
  MapJourneyText,
  MapTrainer,
} from './assessments.ts'
import type { AudioInfo, MapAudio } from './audio.ts'
import type { Bubble } from './bubbles.ts'
import type { PublicationBadge } from './publications.ts'
import type { SkinRule } from './skins.ts'
import type { LevelTheme } from './theme.ts'
import type { View3d } from './view3d.ts'
import type { MapClosing, MapWelcome, WelcomeDocument } from './welcome.ts'

export interface CourseMapSummary {
  id: string
  title: string
  moodleCourseId: number
  moodleSectionId: number | null
  position: number
  imageUrl: string
  bubbleCount: number
  completeCount: number
  publication: PublicationBadge
  theme?: LevelTheme | null
  createdAt: string
  updatedAt: string
}

export type MapFit = 'original' | 'fit-width' | 'fit-height' | 'contain'

export type MapMode = 'explorative' | 'guided'

export type PathStyle = 'dashed' | 'solid' | 'dotted'

export type AmbientKind = 'none' | 'fireflies' | 'snow' | 'leaves' | 'clouds' | 'sparkles'

export type MapIntro = 'none' | 'flyin'

export interface MapInitialView {
  x: number
  y: number
  zoom: number
}

export interface MapSettings {
  schemaVersion: 1
  mode: MapMode
  fit: MapFit
  initialView: MapInitialView | null
  path: {
    visible: boolean
    style: PathStyle
    color: string | null
    animated: boolean
  }
  ambient: {
    kind: AmbientKind
    intensity: number
  }
  intro: MapIntro
  // Background music. Absent or null: none.
  audio?: MapAudio | null
  // The welcome curtain. Null or absent means all defaults; a backend that
  // predates it never sends the key (the editor then hides the tab).
  welcome?: MapWelcome | null
  // DRAFT (see MapClosing): held in the editor and the mock only, never saved.
  closing?: MapClosing | null
  // The practice trainer and the native assessments (contract v2). Both default
  // off; a backend that predates them never sends the keys (the editor panel then
  // does not exist). The level, language and policy are the editor's, never the
  // student's.
  trainer?: MapTrainer | null
  assessments?: MapAssessments | null
  // What the congratulations screens say, per purpose; each field null is the default copy.
  congratulations?: MapCongratulations | null
  // The journey's other texts: after a failed attempt, once the final's attempts are spent, and
  // on the map after a failed check-in; each field null is the default copy. A backend that
  // predates them never sends the keys (the editor then hides them).
  failure?: MapJourneyText | null
  exhausted?: MapJourneyText | null
  routeInstructions?: MapJourneyText | null
  // The level's look and brand name. Null or absent: the original ones; a
  // backend that predates themes never sends the key (the editor hides the tab).
  theme?: LevelTheme | null
}

export interface CourseMapRead {
  id: string
  title: string
  moodleCourseId: number
  moodleSectionId: number | null
  position: number
  imageUrl: string
  settings: MapSettings
  defaultSkinId: string | null
  skinRules: SkinRule[]
  // null: the map has no 3D view (and students get no 2D/3D selector).
  view3d: View3d | null
  audioInfo?: AudioInfo | null
  // Absent on a backend that predates the welcome flow.
  welcomeDocuments?: WelcomeDocument[]
  bubbles: Bubble[]
  revision: number
  createdAt: string
  updatedAt: string
  // Non-blocking notes on a save that went through (additive field of the settings
  // write; absent on a backend that predates it).
  warnings?: { path: string; rule: string; message_key: string }[]
}

// Kept as an alias: most of the existing code refers to the single-map detail
// shape by this name.
export type CourseMapDetail = CourseMapRead

export interface CourseMapListParams {
  moodleCourseId?: number
  q?: string
  limit?: number
  offset?: number
}

export interface CourseMapListResult {
  items: CourseMapSummary[]
  total: number
  limit: number
  offset: number
}

export interface CourseMapPatch {
  title?: string
  imageUrl?: string
}

export interface ReorderCourseMapsInput {
  moodleCourseId: number
  mapIds: string[]
}

export interface ReorderCourseMapsResult {
  items: CourseMapSummary[]
}

export interface CourseMapCreate {
  title: string
  moodleCourseId: number
  imageUrl: string
  moodleSectionId?: number
  theme?: LevelTheme
}

export interface AppearanceUpdate {
  settings: MapSettings
  defaultSkinId: string | null
  skinRules: SkinRule[]
}

// Result of discard-changes / restore: the new draft plus anything the server
// had to adjust on the way (e.g. a skin that no longer exists was reset).
export interface DraftReplaceResult {
  map: CourseMapRead
  warnings: Warning[]
}
