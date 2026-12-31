import assert from 'node:assert/strict'
import { it } from 'node:test'
import {
  BOTTOM_STRIP,
  bringIntoView,
  computeBaseScale,
  isPortraitPhoneSize,
  labelFitsBelow,
  labelOffset,
  labelScale,
  nameShift,
  onScreen,
  stopBox,
  widenedDesign,
} from './fit.ts'
import { clampCamera } from './math.ts'

const design = { width: 1000, height: 500 }

it('scales the map to the way it should fit', () => {
  const viewport = { width: 500, height: 400 }
  assert.equal(computeBaseScale('fit-width', viewport, design), 0.5)
  assert.equal(computeBaseScale('fit-height', viewport, design), 0.8)
  assert.equal(computeBaseScale('contain', viewport, design), 0.5)
  assert.equal(computeBaseScale('original', viewport, design), 1)
  assert.equal(computeBaseScale('fit-width', { width: 0, height: 0 }, design), 1)
})

it('takes the room at its sides, a little, and keeps its height', () => {
  const widthIn = (width: number, height: number) => widenedDesign(design, { width, height }).width
  assert.equal(widthIn(1000, 500), 1000)
  assert.equal(widthIn(1040, 500), 1040)
  assert.equal(widthIn(2000, 500), 1080)
  // Narrower than the picture: as it was.
  assert.equal(widthIn(600, 500), 1000)
  assert.equal(widthIn(0, 0), 1000)
  assert.equal(widenedDesign(design, { width: 2000, height: 500 }).height, 500)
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

it('keeps the name of a stop out of the strip under the buttons', () => {
  const offset = labelOffset(40, false, 1)
  assert.equal(offset, 30)
  assert.equal(labelOffset(40, true, 1), 40)
  // 41 px under the stop's centre, and 60 of strip.
  assert.equal(labelFitsBelow(399, offset, 1, 500), true)
  assert.equal(labelFitsBelow(400, offset, 1, 500), false)
  assert.equal(labelFitsBelow(399, offset, 2, 500), false)
})

it('keeps the size of a name on the screen while the map shrinks', () => {
  assert.equal(labelScale(1), 1)
  assert.equal(labelScale(2), 1)
  assert.equal(labelScale(0.8), 1.25)
  // On a phone that shows the whole map the names would cover it.
  assert.equal(labelScale(0.25), 1.6)
  assert.equal(labelScale(0), 1)
  assert.equal(labelOffset(40, false, 1.5), 35)
})

it('moves a stop into the frame with its name, over the buttons, and no more than it needs', () => {
  const frame = { width: 360, height: 640 }
  const box = stopBox({ size: 60, name: 'Taller 1' }, 1)
  const at = { x: 900, y: 1000 }
  const camera = bringIntoView({ x: 0, y: 0, scale: 1 }, at, box, frame)
  assert.ok(camera.x + at.x + box.half <= frame.width)
  assert.ok(camera.y + at.y + box.below <= frame.height - BOTTOM_STRIP + 0.001)
  // Already in sight: nothing moves.
  assert.deepEqual(bringIntoView(camera, at, box, frame), camera)
})

it('leaves room under the map only for a stop that would end under the buttons', () => {
  const bounds = {
    contentWidth: 1000,
    contentHeight: 500,
    viewportWidth: 1000,
    viewportHeight: 500,
  }
  const still = { x: 0, y: 0, scale: 1 }
  assert.equal(clampCamera(still, bounds, 0, { bottom: 300, strip: 60 }).y, 0)
  assert.equal(clampCamera(still, bounds, 0, { bottom: 480, strip: 60 }).y, -40)
  // Zoomed in, the room is at the end of the way down, not on the way.
  const zoomed = { x: 0, y: -100, scale: 2 }
  assert.equal(clampCamera(zoomed, bounds, 0, { bottom: 480, strip: 60 }).y, -100)
  assert.equal(clampCamera({ ...zoomed, y: -999 }, bounds, 0, { bottom: 480, strip: 60 }).y, -520)
  assert.equal(clampCamera({ ...zoomed, y: -999 }, bounds).y, -500)
})

it('slides a name that the edge of the frame would cut, never off its stop', () => {
  assert.equal(nameShift(500, 100, 20, 1000), 0)
  assert.equal(nameShift(950, 100, 20, 1000), -58)
  assert.equal(nameShift(30, 100, 20, 1000), 78)
  assert.equal(nameShift(5, 100, 20, 1000), 80)
  // The stop itself is out of the frame.
  assert.equal(nameShift(-10, 100, 20, 1000), 0)
})
