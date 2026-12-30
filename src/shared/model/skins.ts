// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).
import type { BubbleIcon } from './bubbles.ts'

export interface SkinRule {
  modname: string
  skinId: string
}

export type SkinShape = 'circle' | 'hexagon' | 'badge' | 'pin'

export type SkinIdleEffect = 'none' | 'float' | 'pulse' | 'breathe'

export type SkinCompletionEffect = 'none' | 'ripple' | 'burst'

export type SkinIconMode = 'auto' | 'preset' | 'none'

export type SkinLabelMode = 'hover' | 'always' | 'never'

export interface SkinPaletteEntry {
  fill: string
  accent: string
  glow: string
}

export interface SkinPalette {
  locked: SkinPaletteEntry
  available: SkinPaletteEntry
  inProgress: SkinPaletteEntry
  complete: SkinPaletteEntry
}

export interface ProceduralSkin {
  schemaVersion: 1
  kind: 'procedural'
  shape: SkinShape
  size: number
  palette: SkinPalette
  icon: {
    mode: SkinIconMode
    preset: BubbleIcon | null
    color: 'auto' | string
  }
  label: {
    mode: SkinLabelMode
  }
  effects: {
    idle: SkinIdleEffect
    ring: boolean
    glow: boolean
    completion: SkinCompletionEffect
  }
}

export type ImageSkinState = 'available' | 'locked' | 'next' | 'inProgress' | 'complete' | 'hover'

export interface ImageSkin {
  schemaVersion: 1
  kind: 'image'
  size: number
  anchor: 'center' | 'bottom'
  states: {
    available: string
    locked: string | null
    next: string | null
    inProgress: string | null
    complete: string | null
    hover: string | null
  }
  label: {
    mode: SkinLabelMode
  }
  effects: {
    idle: 'none' | 'float' | 'breathe'
    completion: SkinCompletionEffect
  }
}

export type SkinConfig = ProceduralSkin | ImageSkin

export interface Skin {
  id: string
  name: string
  builtin: boolean
  isDefault: boolean
  config: SkinConfig
  createdAt: string
  updatedAt: string
}

export interface SkinCreate {
  name: string
  config: SkinConfig
}

export interface SkinPatch {
  name?: string
  config?: SkinConfig
}

export interface SkinListResult {
  items: Skin[]
}
