// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

export interface MapAudio {
  assetId: string
  // 0..1, the volume the viewer starts with (default 0.4).
  volume: number
  loop: boolean
  // Start by itself after the viewer's first tap or key press. The editor
  // pre-selects it when music is first added (the wire default stays false).
  startAfterInteraction: boolean
}

export const DEFAULT_MAP_AUDIO = {
  volume: 0.4,
  loop: true,
  startAfterInteraction: true,
} as const

// Read-only on CourseMapRead and PublishedMapRead: what to show as credit.
export interface AudioInfo {
  title: string
  credit: string
  durationSeconds: number
  // Absent on an older backend: that means "no license" and "no cover", never an
  // error. `coverUrl` is a path for the asset URL resolver (resolveCoverUrl).
  license?: string | null
  coverUrl?: string | null
  // Absent on an older backend: that means "unknown", never "false".
  available?: boolean
}
