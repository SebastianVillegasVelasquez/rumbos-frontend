import { toDesignSpace, type DesignSize } from '../../../../shared/coordinates.ts'
import type { MapFit } from '../../../../shared/model/maps.ts'
import { clampNum, type Camera, type Size } from './math.ts'

export const computeBaseScale = (
  fit: MapFit,
  viewport: { width: number; height: number },
  design: DesignSize
) => {
  if (design.width <= 0 || design.height <= 0 || viewport.width <= 0 || viewport.height <= 0)
    return 1
  switch (fit) {
    case 'original':
      return 1
    case 'fit-height':
      return viewport.height / design.height
    case 'contain':
      return Math.min(viewport.width / design.width, viewport.height / design.height)
    case 'fit-width':
    default:
      return viewport.width / design.width
  }
}

// How much wider than its picture a map may be drawn. The painted ground takes this much
// without looking stretched; the stops are drawn over it and keep their shape. The host's
// frame leaves the same room (format_rumbos, styles.css).
export const MAX_WIDENING = 1.08

// The map takes the free room at its sides, up to that much, and is still seen whole from top to
// bottom. A frame with no such room changes nothing.
export const widenedDesign = (natural: DesignSize, viewport: Size): DesignSize => {
  if (natural.width <= 0 || natural.height <= 0 || viewport.width <= 0 || viewport.height <= 0)
    return natural
  const room = viewport.width / viewport.height / (natural.width / natural.height)
  return { width: natural.width * clampNum(room, 1, MAX_WIDENING), height: natural.height }
}

export const isPortraitPhoneSize = ({ width, height }: { width: number; height: number }) =>
  width > 0 && width < 768 && height > width * 1.2

// A stage point's place on the map's container, in pixels.
export const onScreen = (
  at: { x: number; y: number },
  design: DesignSize,
  viewport: { x: number; y: number; scale: number }
) => {
  const point = toDesignSpace({ x: at.x, y: at.y }, design)
  return { x: viewport.x + point.x * viewport.scale, y: viewport.y + point.y * viewport.scale }
}

const LABEL_GAP = 10
const LABEL_HEIGHT = 22
// The strip of the map under "Continuar" and the corner buttons, in pixels.
export const BOTTOM_STRIP = 60
// Room between what must be seen and the edges of the frame.
const EDGE = 8
// How much larger the next stop is drawn.
export const NEXT_SCALE = 1.25
// The ring around the next stop, for its radius.
const HALO = 1.45

// A name shrinks with the map: it is drawn larger to keep its size on the screen, up to here.
const MAX_LABEL_SCALE = 1.6

export const labelScale = (scale: number) =>
  scale > 0 ? Math.min(MAX_LABEL_SCALE, Math.max(1, 1 / scale)) : 1

// From a stop's centre to the middle of its name, in stage units.
export const labelOffset = (skinSize: number, isNext: boolean, nameScale: number) =>
  (skinSize / 2) * (isNext ? 1.5 : 1) + LABEL_GAP * nameScale

// Half the width of a name's pill, in stage units.
export const nameHalfWidth = (name: string, nameScale: number) =>
  name ? (name.length * 3.4 + 8) * nameScale : 0

// The next stop with its name under it, in pixels around its centre.
export const stopBox = (stop: { size: number; name: string }, scale: number) => {
  const nameScale = labelScale(scale)
  const pin = (stop.size / 2) * HALO * scale
  return {
    pin,
    half: Math.max(pin, nameHalfWidth(stop.name, nameScale) * scale),
    below: stop.name
      ? (labelOffset(stop.size, true, nameScale) + (LABEL_HEIGHT / 2) * nameScale) * scale + 1
      : pin,
  }
}

// The shortest move that puts a stop inside the frame, over the buttons at its foot.
export const bringIntoView = (
  camera: Camera,
  at: { x: number; y: number },
  box: { pin: number; half: number; below: number },
  frame: Size
): Camera => {
  const x = camera.x + at.x * camera.scale
  const y = camera.y + at.y * camera.scale
  const within = (value: number, min: number, max: number) =>
    min > max ? (min + max) / 2 : clampNum(value, min, max)
  return {
    scale: camera.scale,
    x: camera.x + within(x, box.half + EDGE, frame.width - box.half - EDGE) - x,
    y: camera.y + within(y, box.pin + EDGE, frame.height - BOTTOM_STRIP - box.below) - y,
  }
}

// How far a name slides, in pixels, so the edge of the frame does not cut it. It never leaves
// its stop.
export const nameShift = (x: number, half: number, pin: number, width: number) => {
  if (x < 0 || x > width) return 0
  const reach = Math.max(0, half - pin)
  const inside = Math.max(half + EDGE, Math.min(x, width - half - EDGE))
  return clampNum(inside - x, -reach, reach)
}

// A map that fits its frame cannot be moved, so a name down there would stay under the buttons.
export const labelFitsBelow = (
  stopY: number,
  offset: number,
  scale: number,
  viewportHeight: number
) =>
  stopY + (offset + (LABEL_HEIGHT / 2) * labelScale(scale)) * scale <= viewportHeight - BOTTOM_STRIP
