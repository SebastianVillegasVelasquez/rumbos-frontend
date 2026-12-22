import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

// Konva is loaded shape by shape to keep the first download small. A shape used without being
// registered in konva.ts is drawn as an empty group, with only a console warning: this fails first.

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, '..')

const SHAPES = ['Arc', 'Arrow', 'Circle', 'Ellipse', 'Image', 'Label', 'Line', 'Path', 'Rect']
SHAPES.push('RegularPolygon', 'Ring', 'Sprite', 'Star', 'Tag', 'Text', 'TextPath', 'Wedge')

const sources = (readdirSync(src, { recursive: true }) as string[])
  .filter((name) => /\.tsx?$/.test(name) && !name.endsWith('.test.ts'))
  .map((name) => readFileSync(join(src, name), 'utf8'))
  .filter((code) => /lib\/konva(\.ts)?'/.test(code))

describe('konva shape registry', () => {
  const registry = readFileSync(join(here, 'konva.ts'), 'utf8')

  it('registers every shape the app draws', () => {
    const used = new Set<string>()
    for (const code of sources) {
      for (const [, name] of code.matchAll(/new konva\.(\w+)\(/g)) used.add(name)
      for (const [, names] of code.matchAll(/import \{([^}]+)\} from '[^']*lib\/konva(?:\.ts)?'/g))
        for (const name of names.split(',')) used.add(name.trim().split(/\s+as\s+/)[0])
    }
    const missing = [...used].filter(
      (name) => SHAPES.includes(name) && !registry.includes(`konva/lib/shapes/${name}'`)
    )
    assert.deepEqual(missing, [])
    assert.ok(used.has('Circle'), 'the scan found no shape at all')
  })
})
