// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).
import type { AudioInfo } from './audio.ts'
import type { BubbleIcon, BubbleStatus, StopCard } from './bubbles.ts'
import type { BubbleKind, Content } from './content.ts'
import type { MapSettings } from './maps.ts'
import type { SkinConfig, SkinRule } from './skins.ts'
import type { LevelTheme } from './theme.ts'
import type { View3d } from './view3d.ts'
import type { WelcomeDocument } from './welcome.ts'

export interface PublishedMapSummary {
  id: string
  title: string
  moodleCourseId: number
  moodleSectionId: number | null
  position: number
  imageUrl: string
  bubbleCount: number
  completeCount: number
  publicationNumber: number
  publishedAt: string
  theme?: LevelTheme | null
}

export interface PublishedMapListParams {
  moodleCourseId?: number
  limit?: number
  offset?: number
}

export interface PublishedMapListResult {
  items: PublishedMapSummary[]
  total: number
  limit: number
  offset: number
}

export interface PublishedSkin {
  name: string
  isDefault: boolean
  config: SkinConfig
}

export interface PublishedBubble {
  id: string
  kind?: BubbleKind
  activityId: number | null
  content?: Content | null
  x: number
  y: number
  icon: BubbleIcon | null
  skinId: string | null
  sequence: number
  // Always live, not part of a publication.
  status: BubbleStatus
  lessonText?: string | null
  stop?: StopCard | null
}

export interface PublishedMapRead {
  id: string
  title: string
  moodleCourseId: number
  moodleSectionId: number | null
  position: number
  imageUrl: string
  settings: MapSettings
  defaultSkinId: string | null
  skinRules: SkinRule[]
  // What students see in 3D; frozen at publish time like everything below.
  view3d: View3d | null
  audioInfo?: AudioInfo | null
  welcomeDocuments?: WelcomeDocument[]
  // Frozen copies taken at publish time.
  skins: Record<string, PublishedSkin>
  bubbles: PublishedBubble[]
  publicationNumber: number
  publishedAt: string
}
