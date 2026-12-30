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
