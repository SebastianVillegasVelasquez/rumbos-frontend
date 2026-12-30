import { contrastRatio } from '../../../shared/color.ts'
import { hexToOklch, oklchToHex } from './oklch.ts'
import type { LevelTheme, ThemePreset } from '../../../shared/model/theme.ts'

export const AA_TEXT = 4.5
export const AA_UI = 3

const WHITE = '#ffffff'
// The app's own ink (tokens.css --color-ink).
const INK = '#12284a'

// The institutional components on offer. Only English (component 4) is used.
export const COMPONENT_COLORS = [{ id: 'dorado-solar', hex: '#ffc425' }] as const

export const INSTITUTIONAL = {
  vinotinto: '#962d46',
  warmWhite: '#f5f2ee',
  blue: '#3c4797',
}

// The four-tone institutional scale of each component. The graphic guide shows
// the swatches without their values, so they wait for the real ones: until then
// every tone is derived (never invented here).
export const INSTITUTIONAL_SCALES: Partial<Record<string, readonly string[]>> = {}

const defaults: Record<ThemePreset, { component: string }> = {
  rumbos: { component: '#ffb703' },
  fontur: { component: '#ffc425' },
}

// The first tone of `color`'s hue, going down from it, that reaches `ratio`
// against every one of `backgrounds`.
export function darkenUntil(color: string, backgrounds: string[], ratio: number): string {
  const base = hexToOklch(color)
  let hex = color.toLowerCase()
  for (let l = base.l; l > 0 && backgrounds.some((bg) => contrastRatio(hex, bg) < ratio);) {
    l -= 0.01
    hex = oklchToHex({ ...base, l: Math.max(0, l) })
  }
  return hex
}

// The dark stage behind the welcome and the HUD (tokens.css scrims).
export const DARK_STAGE = '#0a0f1e'

// A focus ring is drawn over light cards and over the dark stage alike: one tone
// of the hue that is seen on both (`line` already is on the light ones).
function lightenUntil(color: string, background: string, ratio: number): string {
  const base = hexToOklch(color)
  let hex = color
  for (let l = base.l; l < 1 && contrastRatio(hex, background) < ratio;) {
    l += 0.01
    hex = oklchToHex({ ...base, l: Math.min(1, l) })
  }
  return hex
}

// The more readable of ink and white on a fill. When neither reaches AA (a mid
// tone) black does, since white did not.
export function textOn(fill: string): string {
  const best = contrastRatio(INK, fill) >= contrastRatio(WHITE, fill) ? INK : WHITE
  return contrastRatio(best, fill) >= AA_TEXT ? best : '#000000'
}

const tint = (color: string, lightness: number, chroma: number) => {
  const { c, h } = hexToOklch(color)
  return oklchToHex({ l: lightness, c: Math.min(c, chroma), h })
}

export interface ThemeWarning {
  // The editor words it; `ratio` is what the chosen color gives on white.
  code: 'component-low-contrast'
  ratio: number
  used: string
}

export interface DerivedTheme {
  // CSS custom properties to set on the root; empty for the original look.
  vars: Record<string, string>
  warnings: ThemeWarning[]
}

export const hasOwnColors = (theme: LevelTheme | null | undefined): boolean =>
  Boolean(theme && (theme.preset === 'fontur' || theme.componentColor))

export function deriveTheme(theme: LevelTheme | null | undefined): DerivedTheme {
  if (!theme || !hasOwnColors(theme)) return { vars: {}, warnings: [] }
  const component = (theme.componentColor ?? defaults[theme.preset].component).toLowerCase()
  const fontur = theme.preset === 'fontur'
  const surface = fontur ? INSTITUTIONAL.warmWhite : WHITE
  const paper = fontur ? INSTITUTIONAL.warmWhite : '#fff1d6'
  const surfaces = [surface, paper]

  // Text and white-text buttons. The guide: blue is the functional UI color; vinotinto
  // is for the brand, headers and backgrounds.
  const primary = darkenUntil(fontur ? INSTITUTIONAL.blue : component, surfaces, AA_TEXT)
  // Lines, rings and progress: the component's hue, dark enough to be seen.
  const line = darkenUntil(component, surfaces, AA_UI)
  const header = fontur ? INSTITUTIONAL.vinotinto : component

  const vars: Record<string, string> = {
    '--color-primary': primary,
    '--color-on-primary': textOn(primary),
    '--color-accent': component,
    '--color-on-accent': textOn(component),
    '--color-sun-dark': darkenUntil(component, [tint(component, 0.93, 0.09), surface], AA_TEXT),
    '--color-sun-tint': tint(component, 0.93, 0.09),
    '--color-primary-tint': tint(primary, 0.95, 0.03),
    '--color-line': line,
    '--color-focus': lightenUntil(line, DARK_STAGE, AA_UI),
    '--color-header': header,
    '--color-on-header': textOn(header),
    '--color-header-ghost': textOn(header),
  }
  if (fontur) {
    vars['--color-surface'] = surface
    vars['--color-paper'] = paper
    vars['--color-surface-muted'] = '#ede9e3'
    vars['--color-ink-soft'] = INSTITUTIONAL.blue
  }

  const ratio = contrastRatio(component, surface)
  return {
    vars,
    warnings:
      ratio < AA_UI
        ? [{ code: 'component-low-contrast', ratio: Math.round(ratio * 100) / 100, used: line }]
        : [],
  }
}
