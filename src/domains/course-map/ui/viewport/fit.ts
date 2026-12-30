import { toDesignSpace, type DesignSize } from '../../../../shared/coordinates.ts'
import type { MapFit } from '../../../../shared/model/maps.ts'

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
const BOTTOM_STRIP = 60

// A name shrinks with the map: it is drawn larger to keep its size on the screen, up to here.
const MAX_LABEL_SCALE = 1.6

export const labelScale = (scale: number) =>
  scale > 0 ? Math.min(MAX_LABEL_SCALE, Math.max(1, 1 / scale)) : 1

// From a stop's centre to the middle of its name, in stage units.
export const labelOffset = (skinSize: number, isNext: boolean, nameScale: number) =>
  (skinSize / 2) * (isNext ? 1.5 : 1) + LABEL_GAP * nameScale

// A map that fits its frame cannot be moved, so a name down there would stay under the buttons.
export const labelFitsBelow = (
  stopY: number,
  offset: number,
  scale: number,
  viewportHeight: number
) =>
  stopY + (offset + (LABEL_HEIGHT / 2) * labelScale(scale)) * scale <= viewportHeight - BOTTOM_STRIP
