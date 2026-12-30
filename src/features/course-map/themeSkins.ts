import type { MapSettings } from '../../shared/model/maps.ts'
import type { Skin } from '../../shared/model/skins.ts'
import { hexToOklch, oklchToHex } from '../theme/oklch.ts'
import { deriveTheme } from '../theme/palette.ts'
import type { LevelTheme } from '../../shared/model/theme.ts'

const shade = (hex: string, delta: number) => {
  const color = hexToOklch(hex)
  return oklchToHex({ ...color, l: Math.min(1, Math.max(0, color.l + delta)) })
}

const state = (fill: string) => ({ fill, accent: shade(fill, -0.1), glow: shade(fill, 0.12) })

// Bubbles that fall back to the default skin wear the level's colors. Locked and
// complete keep theirs (they mean something), and so does any skin chosen by hand.
export function themeSkins<T extends Pick<Skin, 'config' | 'isDefault'>>(
  skins: T[],
  vars: Record<string, string>
): T[] {
  const accent = vars['--color-accent']
  const primary = vars['--color-primary']
  if (!accent || !primary) return skins
  return skins.map((skin) =>
    skin.isDefault && skin.config.kind === 'procedural'
      ? {
          ...skin,
          config: {
            ...skin.config,
            palette: {
              ...skin.config.palette,
              available: state(accent),
              inProgress: state(primary),
            },
          },
        }
      : skin
  )
}

// A path with no color of its own is drawn in the level's.
export function themePath(
  path: MapSettings['path'],
  theme: LevelTheme | null
): MapSettings['path'] {
  const line = deriveTheme(theme).vars['--color-line']
  return path.color || !line ? path : { ...path, color: line }
}
