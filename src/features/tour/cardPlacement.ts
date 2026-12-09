// Where the tour's card goes so it never covers what it is pointing at. Pure, so a test can
// check it on every screen size. Coordinates are pixels from the corner of the stage.

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

export interface Placement {
  left: number
  top: number
}

interface PlaceInput {
  stage: { width: number; height: number }
  card: { width: number; height: number }
  // What is highlighted; null when the step points at nothing.
  target: Rect | null
  // Room kept clear at the edges, and between the card and the highlight.
  gutter: number
  gap: number
  // Rooms the card must not sit in (the bottom row of the HUD, for a step that points at nothing).
  reservedBottom?: number
  // For a card of a group of buttons that hangs from a corner: the card goes beside the group, not
  // over the cards below or above the one it points at, when there is room for it.
  side?: 'left' | 'right'
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

export const placeCard = ({
  stage,
  card,
  target,
  gutter,
  gap,
  reservedBottom = 0,
  side,
}: PlaceInput): Placement => {
  const maxLeft = stage.width - card.width - gutter
  const maxTop = stage.height - card.height - gutter - reservedBottom
  if (!target) {
    return {
      left: clamp((stage.width - card.width) / 2, gutter, maxLeft),
      top: clamp(stage.height - card.height - gutter - reservedBottom, gutter, maxTop),
    }
  }
  if (side) {
    const top = clamp(target.top + target.height / 2 - card.height / 2, gutter, maxTop)
    const right = target.left + target.width + gap
    const leftOf = target.left - gap - card.width
    if (side === 'right' && right + card.width <= stage.width - gutter) return { left: right, top }
    if (side === 'left' && leftOf >= gutter) return { left: leftOf, top }
  }
  const centre = target.left + target.width / 2
  const left = clamp(centre - card.width / 2, gutter, maxLeft)
  const below = target.top + target.height + gap
  const above = target.top - gap - card.height
  const roomBelow = stage.height - gutter - below
  const roomAbove = target.top - gap - gutter
  // Below when it fits, else above when it fits, else the side with more room.
  if (roomBelow >= card.height) return { left, top: below }
  if (roomAbove >= card.height) return { left, top: above }
  return roomBelow >= roomAbove
    ? { left, top: clamp(below, gutter, maxTop) }
    : { left, top: clamp(above, gutter, maxTop) }
}

// Whether two rectangles overlap (used to test that the card leaves the highlight alone).
export const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.left + b.width &&
  a.left + a.width > b.left &&
  a.top < b.top + b.height &&
  a.top + a.height > b.top
