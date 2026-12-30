import assert from 'node:assert/strict'
import { it } from 'node:test'
import { computeBaseScale, isPortraitPhoneSize, onScreen } from './fit.ts'

const design = { width: 1000, height: 500 }

it('scales the map to the way it should fit', () => {
  const viewport = { width: 500, height: 400 }
  assert.equal(computeBaseScale('fit-width', viewport, design), 0.5)
  assert.equal(computeBaseScale('fit-height', viewport, design), 0.8)
  assert.equal(computeBaseScale('contain', viewport, design), 0.5)
  assert.equal(computeBaseScale('original', viewport, design), 1)
  assert.equal(computeBaseScale('fit-width', { width: 0, height: 0 }, design), 1)
})

it('tells a phone held upright from other screens', () => {
  assert.equal(isPortraitPhoneSize({ width: 375, height: 812 }), true)
  assert.equal(isPortraitPhoneSize({ width: 812, height: 375 }), false)
  assert.equal(isPortraitPhoneSize({ width: 768, height: 1024 }), false)
})

it('places a point of the map on the screen after moving and zooming', () => {
  const at = onScreen({ x: 0.5, y: 0.5 }, design, { x: 10, y: -20, scale: 2 })
  assert.deepEqual(at, { x: 1010, y: 480 })
})
