import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio } from '../course-map/color.ts'
import { brandName, sharedTheme } from './brand.ts'
import { fontVars } from './fonts.ts'
import { htmlThemeCss } from './htmlTheme.ts'
import { hexToOklch, oklchToHex } from './oklch.ts'
import { AA_TEXT, AA_UI, COMPONENT_COLORS, DARK_STAGE, deriveTheme, textOn } from './palette.ts'
import type { LevelTheme } from './types.ts'

const CHOICES = [
  ...COMPONENT_COLORS.map((c) => c.hex),
  // The custom picker takes any color: other hues, light, mid and dark.
  '#0093d0',
  '#6cb33f',
  '#e1134f',
  '#a21984',
  '#000000',
  '#ffffff',
  '#808080',
  '#ffff00',
  '#777777',
]

test('a level with no theme, or the default one, sets nothing', () => {
  for (const theme of [null, undefined, { preset: 'rumbos' } as LevelTheme]) {
    assert.deepEqual(deriveTheme(theme), { vars: {}, warnings: [] })
    assert.deepEqual(fontVars(theme), {})
  }
})

test('hex survives the trip through OKLCH', () => {
  for (const hex of CHOICES) assert.equal(oklchToHex(hexToOklch(hex)), hex)
})

test('every derived pair meets AA, whatever color is chosen', () => {
  for (const preset of ['rumbos', 'fontur', 'academia'] as const) {
    for (const componentColor of CHOICES) {
      const { vars } = deriveTheme({ preset, componentColor })
      const surface = vars['--color-surface'] ?? '#ffffff'
      const paper = vars['--color-paper'] ?? '#fff1d6'
      const pairs: [string, string, number][] = [
        [vars['--color-primary'], surface, AA_TEXT],
        [vars['--color-primary'], paper, AA_TEXT],
        [vars['--color-on-primary'], vars['--color-primary'], AA_TEXT],
        [vars['--color-on-accent'], vars['--color-accent'], AA_TEXT],
        [vars['--color-on-header'], vars['--color-header'], AA_TEXT],
        [vars['--color-sun-dark'], vars['--color-sun-tint'], AA_TEXT],
        [vars['--color-line'], surface, AA_UI],
        [vars['--color-focus'], surface, AA_UI],
        [vars['--color-focus'], paper, AA_UI],
        [vars['--color-focus'], DARK_STAGE, AA_UI],
      ]
      for (const [fg, bg, ratio] of pairs)
        assert.ok(
          contrastRatio(fg, bg) >= ratio,
          `${preset} ${componentColor}: ${fg} on ${bg} < ${ratio}`
        )
    }
  }
})

test('gold gets dark text and a warning; its lines are darkened', () => {
  const { vars, warnings } = deriveTheme({ preset: 'fontur', componentColor: '#FFC425' })
  assert.equal(textOn('#ffc425'), '#12284a')
  assert.equal(vars['--color-accent'], '#ffc425')
  assert.equal(vars['--color-header'], '#962d46')
  assert.equal(vars['--color-primary'], '#3c4797')
  assert.equal(warnings[0]?.code, 'component-low-contrast')
  assert.notEqual(vars['--color-line'], '#ffc425')
})

test('the academia preset wears the platform: vinotinto buttons, gold accent, soft shadows', () => {
  const { vars } = deriveTheme({ preset: 'academia' })
  assert.equal(vars['--color-primary'], '#8b1e3f')
  assert.equal(vars['--color-on-primary'], '#ffffff')
  assert.equal(vars['--color-header'], '#8b1e3f')
  assert.equal(vars['--color-accent'], '#ffc425')
  assert.equal(vars['--color-ink'], '#1a202c')
  assert.equal(vars['--color-paper'], '#f5f2ee')
  assert.equal(vars['--bw-strong'], '2px')
  assert.match(vars['--shadow-md'], /rgb\(26 32 44/)
  assert.ok(contrastRatio(vars['--color-ink'], vars['--color-paper']) >= AA_TEXT)
  assert.ok(contrastRatio(vars['--color-ink-soft'], vars['--color-paper']) >= AA_TEXT)
})

test('brand name and the shared course theme', () => {
  const fontur: LevelTheme = { preset: 'fontur', brandName: 'La región' }
  assert.equal(brandName(null), 'Rumbos')
  assert.equal(brandName(fontur), 'La región')
  assert.deepEqual(sharedTheme([{ theme: fontur }, { theme: { ...fontur } }]), fontur)
  assert.equal(sharedTheme([{ theme: fontur }, {}]), null)
  assert.equal(sharedTheme([]), null)
})

test('an HTML step gets variables only from a theme', () => {
  const url = (id: string) => `https://api.example.com/assets/${id}`
  assert.deepEqual(htmlThemeCss(null, url), { css: '', loadsFonts: false })
  const themed = htmlThemeCss(
    { preset: 'fontur', fonts: { body: { kind: 'upload', regularAssetId: 'abc' } } },
    url
  )
  assert.match(themed.css, /--rumbos-primary:#3c4797/)
  assert.match(themed.css, /@font-face\{font-family:'rumbos-font-abc'/)
  assert.equal(themed.loadsFonts, true)
})
