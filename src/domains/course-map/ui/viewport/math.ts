// Pure math for the map viewport: wheel normalization, axis locking, camera
// clamping and cursor-anchored zoom. Kept dependency-free (besides the
// shared easing module) so it's easy to reason about - and test, if a
// runner is ever added - in isolation from Konva and React.

export { easeOutCubic } from '../../../../fx/math/easing.ts'

export interface Size {
  width: number
  height: number
}

export interface Camera {
  x: number
  y: number
  scale: number
}

export interface Bounds {
  contentWidth: number
  contentHeight: number
  viewportWidth: number
  viewportHeight: number
}

export const clampNum = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const LINE_HEIGHT_PX = 16
const MAX_WHEEL_DELTA = 120

// Normalizes a wheel event's delta to pixels (deltaMode 0/1/2 = pixel/line/
// page) and caps the magnitude of a single event so OS-level acceleration or
// a fast physical wheel can't throw the camera across the map in one notch.
export function normalizeWheelDelta(
  delta: { deltaX: number; deltaY: number; deltaMode: number },
  viewport: Size
): { dx: number; dy: number } {
  let dx = delta.deltaX
  let dy = delta.deltaY
  if (delta.deltaMode === 1) {
    dx *= LINE_HEIGHT_PX
    dy *= LINE_HEIGHT_PX
  } else if (delta.deltaMode === 2) {
    dx *= viewport.width
    dy *= viewport.height
  }
  return {
    dx: clampNum(dx, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA),
    dy: clampNum(dy, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA),
  }
}

// Picks a single axis so a plain wheel notch never drifts diagonally.
export function dominantAxis(dx: number, dy: number): 'x' | 'y' {
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
}

export function canPanAxis(contentSize: number, viewportSize: number): boolean {
  return contentSize > viewportSize + 0.5
}

// Clamps one axis of a camera position: centers the content when it fits the
// viewport (no panning possible), otherwise keeps the content's edges from
// leaving the viewport (with an optional outward margin, in px).
export function clampAxis(
  pos: number,
  contentSize: number,
  viewportSize: number,
  margin = 0
): number {
  if (contentSize <= viewportSize) return (viewportSize - contentSize) / 2
  const min = viewportSize - contentSize - margin
  const max = margin
  return clampNum(pos, min, max)
}

// Something of the map that has to stay over a strip at the foot of the viewport: `bottom` in
// content units, `strip` in pixels.
export interface KeepClear {
  bottom: number
  strip: number
}

export function clampCamera(
  camera: Camera,
  bounds: Bounds,
  margin = 0,
  keepClear: KeepClear | null = null
): Camera {
  const contentW = bounds.contentWidth * camera.scale
  const contentH = bounds.contentHeight * camera.scale
  return {
    scale: camera.scale,
    x: clampAxis(camera.x, contentW, bounds.viewportWidth, margin),
    y: clampY(camera, contentH, bounds.viewportHeight, margin, keepClear),
  }
}

// Like clampAxis, with room under the content when `keepClear` would end on the strip even at the
// end of the way down.
function clampY(
  camera: Camera,
  contentSize: number,
  viewportSize: number,
  margin: number,
  keepClear: KeepClear | null
): number {
  const lowest = clampAxis(-Infinity, contentSize, viewportSize, margin)
  const room = keepClear
    ? Math.max(0, lowest + keepClear.bottom * camera.scale - (viewportSize - keepClear.strip))
    : 0
  if (contentSize <= viewportSize) return lowest - room
  return clampNum(camera.y, lowest - room, margin)
}

// Zooms around a screen-space point (e.g. the cursor), keeping the content
// point under it fixed.
export function zoomAtPoint(
  camera: Camera,
  screenPoint: { x: number; y: number },
  factor: number,
  minScale: number,
  maxScale: number
): Camera {
  const nextScale = clampNum(camera.scale * factor, minScale, maxScale)
  if (nextScale === camera.scale) return camera
  const contentX = (screenPoint.x - camera.x) / camera.scale
  const contentY = (screenPoint.y - camera.y) / camera.scale
  return {
    scale: nextScale,
    x: screenPoint.x - contentX * nextScale,
    y: screenPoint.y - contentY * nextScale,
  }
}

export function camerasClose(a: Camera, b: Camera, posEps = 0.25, scaleEps = 0.0005): boolean {
  return (
    Math.abs(a.x - b.x) < posEps &&
    Math.abs(a.y - b.y) < posEps &&
    Math.abs(a.scale - b.scale) < scaleEps
  )
}
