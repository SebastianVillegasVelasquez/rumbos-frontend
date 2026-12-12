// A level's theme: what the editor chose. Colors are derived (palette.ts), never stored.
export type ThemePreset = 'rumbos' | 'fontur' | 'academia'

export type BuiltinFontId = 'rumbos' | 'nunito-sans' | 'verdana'

export type FontRef =
  | { kind: 'builtin'; id: BuiltinFontId }
  | { kind: 'upload'; regularAssetId: string; boldAssetId?: string | null }

export interface LevelTheme {
  version?: 1
  preset: ThemePreset
  // null: the preset's own color.
  componentColor?: string | null
  fonts?: { heading?: FontRef | null; body?: FontRef | null } | null
  brandName?: string | null
}
