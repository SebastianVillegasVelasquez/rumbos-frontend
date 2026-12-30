import type { BuiltinFontId, FontRef, LevelTheme } from '../../../shared/model/theme.ts'

export const FONT_STACKS: Record<BuiltinFontId, string | null> = {
  // The app's own fonts: nothing to override.
  rumbos: null,
  'nunito-sans': "'Nunito Sans Variable', 'Nunito Sans', system-ui, sans-serif",
  verdana: 'Verdana, Geneva, "DejaVu Sans", sans-serif',
}

// One family per uploaded file set, so two levels never share a face by name.
export const uploadFamily = (ref: Extract<FontRef, { kind: 'upload' }>): string =>
  `rumbos-font-${ref.regularAssetId}`

const stackOf = (ref: FontRef | null | undefined): string | null => {
  if (!ref) return null
  if (ref.kind === 'builtin') return FONT_STACKS[ref.id]
  return `'${uploadFamily(ref)}', system-ui, sans-serif`
}

export function fontVars(theme: LevelTheme | null | undefined): Record<string, string> {
  const vars: Record<string, string> = {}
  const heading = stackOf(theme?.fonts?.heading)
  const body = stackOf(theme?.fonts?.body)
  if (heading) vars['--font-heading'] = heading
  if (body) vars['--font-body'] = body
  return vars
}

export const uploadedFonts = (
  theme: LevelTheme | null | undefined
): Extract<FontRef, { kind: 'upload' }>[] =>
  [theme?.fonts?.heading, theme?.fonts?.body].filter(
    (ref): ref is Extract<FontRef, { kind: 'upload' }> => ref?.kind === 'upload'
  )
