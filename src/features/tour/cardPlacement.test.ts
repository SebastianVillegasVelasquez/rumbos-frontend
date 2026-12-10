import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { overlaps, placeCard, type Rect } from './cardPlacement.ts'

const base = { gutter: 8, gap: 12 }
const card = { width: 320, height: 180 }

const sizes = [
  { width: 1366, height: 768 },
  { width: 768, height: 1024 },
  { width: 412, height: 915 },
  { width: 360, height: 640 },
  { width: 640, height: 360 },
]

describe('card placement', () => {
  it('goes below the highlight when there is room', () => {
    const target: Rect = { left: 20, top: 20, width: 44, height: 44 }
    const place = placeCard({ ...base, stage: sizes[0], card, target })
    assert.equal(place.top, target.top + target.height + base.gap)
  })

  it('goes above the highlight when there is no room below', () => {
    const target: Rect = { left: 1300, top: 700, width: 44, height: 44 }
    const place = placeCard({ ...base, stage: sizes[0], card, target })
    assert.equal(place.top, target.top - base.gap - card.height)
  })

  it('never leaves the stage, whatever the screen', () => {
    for (const stage of sizes)
      for (const fx of [0, 0.5, 1])
        for (const fy of [0, 0.5, 1]) {
          const target: Rect = {
            left: fx * (stage.width - 44),
            top: fy * (stage.height - 44),
            width: 44,
            height: 44,
          }
          const w = Math.min(card.width, stage.width - 2 * base.gutter)
          const place = placeCard({
            ...base,
            stage,
            card: { width: w, height: card.height },
            target,
          })
          assert.ok(place.left >= base.gutter, `left ${JSON.stringify([stage, target])}`)
          assert.ok(place.left + w <= stage.width - base.gutter + 0.001)
          assert.ok(place.top >= base.gutter)
          assert.ok(place.top + card.height <= stage.height - base.gutter + 0.001)
        }
  })

  it('does not cover the highlight whenever the screen is tall enough for both', () => {
    for (const stage of sizes.filter((size) => size.height >= 640))
      for (const fx of [0, 0.5, 1])
        for (const fy of [0, 0.25, 0.5, 0.75, 1]) {
          const target: Rect = {
            left: fx * (stage.width - 44),
            top: fy * (stage.height - 44),
            width: 44,
            height: 44,
          }
          const w = Math.min(card.width, stage.width - 2 * base.gutter)
          const place = placeCard({
            ...base,
            stage,
            card: { width: w, height: card.height },
            target,
          })
          assert.equal(
            overlaps({ ...place, width: w, height: card.height }, target),
            false,
            JSON.stringify([stage, target, place])
          )
        }
  })

  it('goes beside a group of buttons when there is room, and below or above it when there is not', () => {
    const wide = { width: 1366, height: 768 }
    const first: Rect = { left: 8, top: 200, width: 300, height: 52 }
    const right = placeCard({ ...base, stage: wide, card, target: first, side: 'right' })
    assert.equal(right.left, first.left + first.width + base.gap)
    assert.equal(overlaps({ ...right, ...card }, first), false)
    const lowRight: Rect = { left: 1050, top: 500, width: 300, height: 52 }
    const left = placeCard({ ...base, stage: wide, card, target: lowRight, side: 'left' })
    assert.equal(left.left, lowRight.left - base.gap - card.width)
    // A phone has no room beside the cards: the card goes below or above them.
    const phone = { width: 412, height: 915 }
    const narrow: Rect = { left: 8, top: 200, width: 300, height: 52 }
    const under = placeCard({
      ...base,
      stage: phone,
      card: { width: 380, height: 180 },
      target: narrow,
      side: 'right',
    })
    assert.equal(under.top, narrow.top + narrow.height + base.gap)
  })

  it('sits at the bottom, centred, when it points at nothing, above what the HUD keeps there', () => {
    const place = placeCard({ ...base, stage: sizes[0], card, target: null, reservedBottom: 60 })
    assert.equal(place.left, (1366 - 320) / 2)
    assert.equal(place.top, 768 - 180 - 8 - 60)
  })
})
