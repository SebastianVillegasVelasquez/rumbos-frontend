import { useEffect, useSyncExternalStore } from 'react'
import { resolveImageUrl } from '../../assets/index.ts'
import { brandName } from '../domain/brand.ts'
import { fontVars, uploadFamily, uploadedFonts } from '../domain/fonts.ts'
import { deriveTheme } from '../domain/palette.ts'
import type { LevelTheme } from '../../../shared/model/theme.ts'

// Who decides the look, strongest first: the editor's unsaved draft, the open
// level, the course's level list. A slot that holds undefined has no say; null
// means "the original look".
const SLOTS = ['preview', 'level', 'course'] as const
export type ThemeSlot = (typeof SLOTS)[number]

const slots = new Map<ThemeSlot, LevelTheme | null>()
const listeners = new Set<() => void>()
let applied: string[] = []
const loaded = new Set<string>()

export const activeTheme = (): LevelTheme | null => {
  const slot = SLOTS.find((name) => slots.has(name))
  return slot ? (slots.get(slot) ?? null) : null
}

const loadFonts = (theme: LevelTheme | null) => {
  if (theme?.fonts?.heading?.kind === 'builtin' && theme.fonts.heading.id === 'nunito-sans')
    void import('@fontsource-variable/nunito-sans')
  if (theme?.fonts?.body?.kind === 'builtin' && theme.fonts.body.id === 'nunito-sans')
    void import('@fontsource-variable/nunito-sans')
  for (const ref of uploadedFonts(theme)) {
    const family = uploadFamily(ref)
    const files = [
      [ref.regularAssetId, '400'],
      [ref.boldAssetId, '700'],
    ] as const
    for (const [assetId, weight] of files) {
      if (!assetId || loaded.has(`${family}/${assetId}`)) continue
      loaded.add(`${family}/${assetId}`)
      const face = new FontFace(family, `url("${resolveImageUrl(`/assets/${assetId}`)}")`, {
        weight,
        display: 'swap',
      })
      document.fonts.add(face)
      // Only the body text is worth fetching before it is used. A font that
      // cannot load leaves the fallback of the stack.
      if (theme?.fonts?.body === ref && weight === '400') face.load().catch(() => {})
    }
  }
}

// Without a theme nothing is set, so the original look is untouched.
const apply = () => {
  if (typeof document === 'undefined') return
  const theme = activeTheme()
  const vars = { ...deriveTheme(theme).vars, ...fontVars(theme) }
  const { style } = document.documentElement
  for (const name of applied) if (!(name in vars)) style.removeProperty(name)
  for (const [name, value] of Object.entries(vars)) style.setProperty(name, value)
  applied = Object.keys(vars)
  loadFonts(theme)
}

const publish = () => {
  apply()
  for (const listener of listeners) listener()
}

export const setThemeSlot = (slot: ThemeSlot, theme: LevelTheme | null | undefined) => {
  if (theme === undefined) {
    if (!slots.delete(slot)) return
  } else {
    if (slots.has(slot) && slots.get(slot) === theme) return
    slots.set(slot, theme)
  }
  publish()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useThemeSlot = (slot: ThemeSlot, theme: LevelTheme | null | undefined) => {
  useEffect(() => {
    setThemeSlot(slot, theme)
  }, [slot, theme])
  useEffect(() => () => setThemeSlot(slot, undefined), [slot])
}

export const useActiveTheme = (): LevelTheme | null => useSyncExternalStore(subscribe, activeTheme)

export const useBrandName = (): string => brandName(useActiveTheme())
