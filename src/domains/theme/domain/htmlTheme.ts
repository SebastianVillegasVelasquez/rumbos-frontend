import { fontVars, uploadFamily, uploadedFonts } from './fonts.ts'
import { deriveTheme } from './palette.ts'
import type { LevelTheme } from '../../../shared/model/theme.ts'

// Over the frame's base styles and under the author's. Every use falls back to
// the base value, so a theme that only changes fonts leaves the colors alone.
const THEMED_CSS =
  'body{font-family:var(--rumbos-font-body,system-ui,sans-serif);background:var(--rumbos-surface,#fff)}' +
  'h1,h2,h3,h4,h5,h6{font-family:var(--rumbos-font-heading,inherit)}' +
  'a{color:var(--rumbos-link,#0b4fb3)}' +
  'a:focus-visible,summary:focus-visible{outline-color:var(--rumbos-link,#0b4fb3)}'

// The theme inside the sandboxed frame of an HTML step, which inherits nothing
// from the app: --rumbos-* variables the base styles (and the author, if they
// want) can use. Empty without a theme.
export function htmlThemeCss(
  theme: LevelTheme | null,
  fontUrl: (assetId: string) => string
): { css: string; loadsFonts: boolean } {
  const colors = deriveTheme(theme).vars
  const fonts = fontVars(theme)
  const vars = [
    ['--rumbos-primary', colors['--color-primary']],
    ['--rumbos-accent', colors['--color-accent']],
    ['--rumbos-surface', colors['--color-surface']],
    ['--rumbos-link', colors['--color-primary']],
    ['--rumbos-font-heading', fonts['--font-heading']],
    ['--rumbos-font-body', fonts['--font-body']],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]))
  const faces = uploadedFonts(theme).flatMap((ref) =>
    (
      [
        [ref.regularAssetId, 400],
        [ref.boldAssetId, 700],
      ] as const
    ).flatMap(([assetId, weight]) =>
      assetId
        ? [
            `@font-face{font-family:'${uploadFamily(ref)}';src:url("${fontUrl(assetId)}") format("woff2");font-weight:${weight};font-display:swap}`,
          ]
        : []
    )
  )
  const root = vars.length ? `:root{${vars.map(([k, v]) => `${k}:${v}`).join(';')}}` : ''
  return {
    css: root ? faces.join('') + root + THEMED_CSS : '',
    loadsFonts: faces.length > 0,
  }
}
