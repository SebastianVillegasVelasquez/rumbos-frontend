import { contrastRatio } from '../course-map/color.ts'
import { hexToOklch, oklchToHex } from './oklch.ts'
import type { LevelTheme, ThemePreset } from './types.ts'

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

// The Academia de Turismo platform (its Moodle theme): vinotinto for buttons and
// headers, gold for the accent, a dark slate ink, warm-white paper and soft
// shadows. The values are the platform's own, so the map and the course pages
// read as one product.
export const ACADEMIA = {
  vinotinto: '#8b1e3f',
  gold: '#ffc425',
  ink: '#1a202c',
  inkSoft: '#5b5450',
  paper: '#f5f2ee',
  surfaceMuted: '#ede9e3',
}

// The four-tone institutional scale of each component. The graphic guide shows
// the swatches without their values, so they wait for the real ones: until then
// every tone is derived (never invented here).
export const INSTITUTIONAL_SCALES: Partial<Record<string, readonly string[]>> = {}

const defaults: Record<ThemePreset, { component: string }> = {
  rumbos: { component: '#ffb703' },
  fontur: { component: '#ffc425' },
  academia: { component: ACADEMIA.gold },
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
  Boolean(
    theme && (theme.preset === 'fontur' || theme.preset === 'academia' || theme.componentColor)
  )

export function deriveTheme(theme: LevelTheme | null | undefined): DerivedTheme {
  if (!theme || !hasOwnColors(theme)) return { vars: {}, warnings: [] }
  if (theme.preset === 'academia') return deriveAcademia(theme)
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

// The platform's look. Buttons and headers are vinotinto with white text; the
// component color (gold unless the editor picks another) is the accent. Borders
// are thinner and shadows soft and blurred, like the platform's cards, instead
// of the original hard ink offsets.
function deriveAcademia(theme: LevelTheme): DerivedTheme {
  const component = (theme.componentColor ?? ACADEMIA.gold).toLowerCase()
  const surface = WHITE
  const paper = ACADEMIA.paper
  const surfaces = [surface, paper]
  const primary = darkenUntil(ACADEMIA.vinotinto, surfaces, AA_TEXT)
  const line = darkenUntil(component, surfaces, AA_UI)
  const header = ACADEMIA.vinotinto
  const vars: Record<string, string> = {
    '--color-ink': ACADEMIA.ink,
    '--color-ink-soft': ACADEMIA.inkSoft,
    '--color-surface': surface,
    '--color-paper': paper,
    '--color-surface-muted': ACADEMIA.surfaceMuted,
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
    '--bw-strong': '2px',
    '--bw-soft': '1.5px',
    '--shadow-sm': '0 2px 6px rgb(26 32 44 / 0.16)',
    '--shadow-md': '0 6px 16px rgb(26 32 44 / 0.18)',
    '--shadow-md-hover': '0 10px 24px rgb(26 32 44 / 0.22)',
    '--shadow-lg': '0 16px 32px rgb(26 32 44 / 0.22)',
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
