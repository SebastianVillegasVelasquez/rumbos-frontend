import { sameJson } from '../../../shared/canonicalJson.ts'
import type { LevelTheme } from '../../../shared/model/theme.ts'

export const DEFAULT_BRAND = 'Rumbos'

export const brandName = (theme: LevelTheme | null | undefined): string =>
  theme?.brandName?.trim() || DEFAULT_BRAND

// What the course's level list wears: the theme its levels share, or the
// original one when they differ.
export function sharedTheme(
  levels: ReadonlyArray<{ theme?: LevelTheme | null }>
): LevelTheme | null {
  const first = levels[0]?.theme ?? null
  return levels.every((level) => sameJson(level.theme ?? null, first)) ? first : null
}
