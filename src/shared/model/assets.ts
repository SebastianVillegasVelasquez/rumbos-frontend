// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).
import type { Warning } from './api.ts'

export type ImageAssetKind = 'background' | 'bubble' | 'image'

// Contract: audio assets (background music). Their `url` is "/assets/{id}" and
// supports HTTP Range requests (iOS Safari will not play audio without them).
export type AssetKind = ImageAssetKind | 'audio' | 'document' | 'font'

export type AudioMime = 'audio/mpeg' | 'audio/mp4'

// "library" is curated by OBJ Digital and global; "tenant" is what this site's
// editors uploaded.
export type AssetScope = 'library' | 'tenant'

export interface Asset {
  id: string
  kind: AssetKind
  mime: string
  width: number
  height: number
  bytes: number
  url: string
  thumbUrl: string | null
  // Audio only.
  durationSeconds?: number | null
  // Audio only; absent on an older backend (no covers, no license field).
  license?: string | null
  coverAssetId?: string | null
  coverUrl?: string | null
  title: string
  credit: string | null
  originalFilename: string | null
  createdAt: string
}

export interface AssetUsage {
  maps: number
  skins: number
  publications: number
}

export interface AssetListItem extends Asset {
  usage: AssetUsage
  // False when the file is missing on the server. Absent on an older backend:
  // that means "unknown", never "false".
  available?: boolean
}

export interface AssetListParams {
  kind?: AssetKind
  scope?: AssetScope
  q?: string
  limit?: number
  offset?: number
}

export interface AssetListResult {
  items: AssetListItem[]
  total: number
  limit: number
  offset: number
}

export interface AssetCreate {
  file: File
  kind: AssetKind
  title?: string
  credit?: string
  // Audio only. The editor must tick the rights declaration; it is sent as
  // rightsDeclared="true".
  license?: string
  rightsDeclared?: boolean
  // Audio only. Optional artwork; without it the backend extracts any embedded one.
  cover?: File
  // Upload progress as a 0..1 fraction (real client only).
  onProgress?: (fraction: number) => void
}

// `created` is false when the backend answered 200: identical content already
// existed and that asset was returned instead of storing a duplicate.
export interface AssetCreateResult {
  asset: Asset
  created: boolean
  // e.g. cover_dropped: the embedded artwork was unusable. Absent on an older backend.
  warnings?: Warning[]
}

export interface AssetPatch {
  title?: string
  credit?: string | null
}
