import type { AudioInfo } from '../../../shared/model/audio.ts'
import type { RenderableBubble } from '../../../shared/model/bubbles.ts'
import type { CourseMapRead, MapSettings } from '../../../shared/model/maps.ts'
import type { PublishedMapRead } from '../../../shared/model/published.ts'
import type { Skin, SkinRule } from '../../../shared/model/skins.ts'
import type { View3d } from '../../../shared/model/view3d.ts'
import type { WelcomeDocument } from '../../../shared/model/welcome.ts'

// One normalized shape for everything that draws a map (canvas, FX engine,
// skin resolution), regardless of where it came from. Editors render the draft
// and students render a published snapshot; both are adapted into this so the
// renderer never has to know the difference.
export interface RenderableMap {
  id: string
  title: string
  moodleCourseId: number
  moodleSectionId: number | null
  imageUrl: string
  settings: MapSettings
  defaultSkinId: string | null
  skinRules: SkinRule[]
  // null: no 3D view, so no 2D/3D selector.
  view3d: View3d | null
  // Background music: the editor's settings and the credit to show. Null when
  // the map has none (or the credit is missing, so it cannot be credited).
  audio: { settings: NonNullable<MapSettings['audio']>; info: AudioInfo } | null
  // The documents the welcome flow's PDF steps use; absent on an older backend.
  welcomeDocuments?: WelcomeDocument[]
  // Skins to resolve against: the live /skins list for a draft, the frozen
  // copies stored in the snapshot for a publication.
  skins: Skin[]
  bubbles: RenderableBubble[]
  source: 'draft' | 'published'
  publicationNumber: number | null
}

const audioOf = (
  settings: MapSettings,
  info: AudioInfo | null | undefined
): RenderableMap['audio'] => (settings.audio && info ? { settings: settings.audio, info } : null)

export const draftToRenderable = (map: CourseMapRead, skins: Skin[]): RenderableMap => ({
  id: map.id,
  title: map.title,
  moodleCourseId: map.moodleCourseId,
  moodleSectionId: map.moodleSectionId,
  imageUrl: map.imageUrl,
  settings: map.settings,
  defaultSkinId: map.defaultSkinId,
  skinRules: map.skinRules,
  view3d: map.view3d,
  audio: audioOf(map.settings, map.audioInfo),
  welcomeDocuments: map.welcomeDocuments,
  skins,
  bubbles: map.bubbles,
  source: 'draft',
  publicationNumber: null,
})

export const publishedToRenderable = (map: PublishedMapRead): RenderableMap => ({
  id: map.id,
  title: map.title,
  moodleCourseId: map.moodleCourseId,
  moodleSectionId: map.moodleSectionId,
  imageUrl: map.imageUrl,
  settings: map.settings,
  defaultSkinId: map.defaultSkinId,
  skinRules: map.skinRules,
  view3d: map.view3d,
  audio: audioOf(map.settings, map.audioInfo),
  welcomeDocuments: map.welcomeDocuments,
  skins: Object.entries(map.skins).map(([id, skin]) => ({
    id,
    name: skin.name,
    builtin: false,
    isDefault: skin.isDefault,
    config: skin.config,
    createdAt: map.publishedAt,
    updatedAt: map.publishedAt,
  })),
  bubbles: map.bubbles,
  source: 'published',
  publicationNumber: map.publicationNumber,
})
