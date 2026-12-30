// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

// A scene is a hand-authored 3D world with a fixed number of zones; the
// backend lists the ones it accepts, the frontend registry the ones it can draw.
export interface Scene3d {
  id: string
  zoneCount: number
}

export interface Scene3dListResult {
  items: Scene3d[]
}

// Plain text per language; a missing language falls back to the scene's own
// built-in text. Limits: TITLE3D_MAX_LENGTH / DESCRIPTION3D_MAX_LENGTH.
export interface LocalizedText3d {
  es?: string
  en?: string
}

export interface View3dBinding {
  // 0 <= zoneId < the scene's zoneCount; one bubble per zone and vice versa.
  zoneId: number
  bubbleId: string
  title: LocalizedText3d | null
  description: LocalizedText3d | null
}

export interface View3d {
  scene: string
  bindings: View3dBinding[]
}
