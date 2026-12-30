import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { GAP, GUTTER, hudMetrics, overlaps, type HudInput, type Rect } from './metrics.ts'

const widths = [320, 360, 375, 390, 412, 479, 480, 540, 600, 640, 720, 768, 844, 1024, 1280, 1920]
const heights = [320, 360, 390, 568, 640, 800, 900]

const grid = function* () {
  for (const width of widths)
    for (const height of heights)
      for (const guardsTouch of [false, true])
        for (const hasPreviewPill of [false, true])
          yield { width, height, guardsTouch, hasPreviewPill } satisfies HudInput
}

const describeInput = (input: HudInput) => JSON.stringify(input)

describe('hudMetrics', () => {
  it('never lets anything touch the corner the host reserves', () => {
    for (const input of grid()) {
      const { rects } = hudMetrics(input)
      for (const [name, rect] of Object.entries(rects)) {
        if (name === 'corner' || !rect) continue
        assert.equal(
          overlaps(rect as Rect, rects.corner),
          false,
          `${name} enters the corner at ${describeInput(input)}`
        )
      }
    }
  })

  it('keeps the HUD controls from overlapping each other', () => {
    const names = ['topLeft', 'chip', 'pill', 'cluster', 'zoom', 'guard', 'continue'] as const
    for (const input of grid()) {
      // Phone-sized portrait or landscape only; a 320 px-wide, 900 px-tall
      // window is not a real device, but it is still checked.
      const { rects } = hudMetrics(input)
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          const a = rects[names[i]]
          const b = rects[names[j]]
          if (!a || !b) continue
          assert.equal(
            overlaps(a, b),
            false,
            `${names[i]} overlaps ${names[j]} at ${describeInput(input)}`
          )
        }
      }
    }
  })

  it('keeps every control inside the viewport', () => {
    for (const input of grid()) {
      const { rects } = hudMetrics(input)
      for (const [name, rect] of Object.entries(rects)) {
        if (!rect) continue
        assert.ok(
          rect.x >= 0 &&
            rect.y >= 0 &&
            rect.x + rect.w <= input.width &&
            rect.y + rect.h <= input.height,
          `${name} leaves the viewport at ${describeInput(input)}`
        )
      }
    }
  })

  it('moves the level chip to the top below 480 px, at most min(60vw, 280px)', () => {
    const narrow = hudMetrics({ ...base, width: 360 })
    assert.equal(narrow.chipOnTop, true)
    assert.ok(narrow.chipMaxWidth <= Math.min(360 * 0.6, 280))
    const wide = hudMetrics({ ...base, width: 480 })
    assert.equal(wide.chipOnTop, false)
  })

  it('keeps the unfolded lists inside the screen and out of the host corner', () => {
    for (const input of grid()) {
      const { fanWidth, menuMaxHeight, toolsMaxHeight, rects } = hudMetrics(input)
      const menu: Rect = {
        x: GUTTER,
        y: rects.topLeft.y + rects.topLeft.h + GAP,
        w: fanWidth,
        h: menuMaxHeight,
      }
      const tools: Rect = {
        // Beside the zoom.
        x: rects.zoom.x - GAP - fanWidth,
        y: rects.cluster.y - GAP - toolsMaxHeight,
        w: fanWidth,
        h: toolsMaxHeight,
      }
      for (const [name, rect] of Object.entries({ menu, tools })) {
        assert.ok(rect.w >= 200, `${name} is too narrow at ${describeInput(input)}`)
        assert.ok(
          rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= input.width,
          `${name} leaves the viewport at ${describeInput(input)}`
        )
        assert.equal(
          overlaps(rect, rects.corner),
          false,
          `${name} enters the corner at ${describeInput(input)}`
        )
      }
    }
  })

  it('keeps "Continuar" readable at the smallest sizes', () => {
    for (const input of grid()) {
      const metrics = hudMetrics(input)
      assert.ok(
        !metrics.continueIconOnly,
        `no room for the label at ${describeInput(input)} (${metrics.continueMaxWidth}px)`
      )
    }
  })

  it('every control is at least 44 px', () => {
    const { rects } = hudMetrics({ ...base, width: 360, height: 640, guardsTouch: true })
    for (const rect of [rects.topLeft, rects.zoom, rects.guard, rects.continue]) {
      assert.ok(rect && rect.h >= 44 && rect.w >= 44)
    }
  })
})

const base: HudInput = {
  width: 360,
  height: 640,
  guardsTouch: false,
  hasPreviewPill: false,
}
