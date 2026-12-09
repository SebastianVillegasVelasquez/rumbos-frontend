// The geometry of the student HUD, as numbers.
//
// The HUD is a set of small controls pinned to the edges of the map. Whether
// they collide depends only on the viewport, a few flags and fixed sizes, so
// the layout rules live here as a pure function: the stage renders from it and
// a test walks a grid of screen sizes to prove nothing overlaps and nothing
// enters the corner the host reserves.

export const TOUCH_TARGET = 44
export const GAP = 8
export const GUTTER = 8
// The host's exit control in fullscreen (contract v5.4). The HUD leaves this
// square empty at all times, fullscreen or not.
export const CORNER = 64

// Breakpoints. Below NARROW the level chip moves to the top; below COMPACT the
// bottom sheet and the shorter "Continuar" are used.
export const NARROW = 480
export const COMPACT = 640

const CHIP_HEIGHT = 52
const GUARD_TEXT_WIDTH = 140
const MIN_CONTINUE_WIDTH = 96
const MAX_CONTINUE_WIDTH = 320
// The widest a group of cards unfolds.
const FAN_WIDTH = 288

export interface HudInput {
  width: number
  height: number
  // A touch screen embedded in the host page: the "Mover el mapa" button exists.
  guardsTouch: boolean
  hasPreviewPill: boolean
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface HudMetrics {
  // Below COMPACT: a bottom sheet instead of a side panel.
  compact: boolean
  chipOnTop: boolean
  guardCompact: boolean
  chipMaxWidth: number
  pillMaxWidth: number
  // What each group of cards may use when unfolded (it scrolls when it needs more).
  fanWidth: number
  menuMaxHeight: number
  toolsMaxHeight: number
  continueMaxWidth: number
  // Too little room for the label: show the icon only.
  continueIconOnly: boolean
  // The folded state: one button per corner. The unfolded cards overlay the map for as
  // long as the viewer wants them and are kept inside the screen and out of `corner`.
  rects: {
    corner: Rect
    topLeft: Rect
    chip: Rect
    pill: Rect | null
    cluster: Rect
    guard: Rect | null
    continue: Rect
  }
}

export const hudMetrics = (input: HudInput): HudMetrics => {
  const { width, height, guardsTouch, hasPreviewPill } = input

  const chipOnTop = width < NARROW
  const guardCompact = guardsTouch && width < COMPACT
  const guardWidth = guardsTouch ? (guardCompact ? TOUCH_TARGET : GUARD_TEXT_WIDTH) : 0

  // Below NARROW the chip is centered at the top between the menu button on the
  // left and the corner on the right, so it is held a little under the 60vw
  // ceiling to keep clear of both on the narrowest phones.
  const chipMaxWidth = chipOnTop ? Math.min(width * 0.56, 280) : Math.min(width * 0.34, 256)
  const pillMaxWidth = Math.min(width * 0.6, 240)

  // The cards of the top-left group hang below its button and may not reach into the
  // corner the host reserves; those of the bottom-right group rise from its button and
  // stop under the corner.
  const fanWidth = Math.min(FAN_WIDTH, width - 2 * GUTTER - CORNER)
  const menuMaxHeight = Math.max(0, height - 2 * GUTTER - TOUCH_TARGET - GAP)
  const toolsMaxHeight = Math.max(0, height - CORNER - GAP - GUTTER - TOUCH_TARGET - GAP)

  const leftReserve = guardsTouch ? GUTTER + guardWidth : chipOnTop ? GUTTER : GUTTER + chipMaxWidth
  const rightReserve = GUTTER + TOUCH_TARGET
  const side = Math.max(leftReserve, rightReserve) + GAP
  const rawContinue = Math.min(MAX_CONTINUE_WIDTH, width - 2 * side)
  const continueIconOnly = rawContinue < MIN_CONTINUE_WIDTH
  const continueMaxWidth = Math.max(TOUCH_TARGET, rawContinue)

  const topLeft: Rect = { x: GUTTER, y: GUTTER, w: TOUCH_TARGET, h: TOUCH_TARGET }

  const guard: Rect | null = guardsTouch
    ? { x: GUTTER, y: height - GUTTER - TOUCH_TARGET, w: guardWidth, h: TOUCH_TARGET }
    : null

  const chip: Rect = chipOnTop
    ? { x: (width - chipMaxWidth) / 2, y: GUTTER, w: chipMaxWidth, h: CHIP_HEIGHT }
    : {
        x: GUTTER,
        y: height - GUTTER - (guardsTouch ? TOUCH_TARGET + GAP : 0) - CHIP_HEIGHT,
        w: chipMaxWidth,
        h: CHIP_HEIGHT,
      }

  return {
    compact: width < COMPACT,
    chipOnTop,
    guardCompact,
    chipMaxWidth,
    pillMaxWidth,
    fanWidth,
    menuMaxHeight,
    toolsMaxHeight,
    continueMaxWidth,
    continueIconOnly,
    rects: {
      corner: { x: width - CORNER, y: 0, w: CORNER, h: CORNER },
      topLeft,
      chip,
      pill: hasPreviewPill
        ? {
            x: GUTTER,
            // Centered, but never up into the menu button at the top left.
            y: Math.max(height / 2 - TOUCH_TARGET / 2, topLeft.y + topLeft.h + GAP),
            w: pillMaxWidth,
            h: TOUCH_TARGET,
          }
        : null,
      cluster: {
        x: width - GUTTER - TOUCH_TARGET,
        y: height - GUTTER - TOUCH_TARGET,
        w: TOUCH_TARGET,
        h: TOUCH_TARGET,
      },
      guard,
      continue: {
        x: (width - continueMaxWidth) / 2,
        y: height - GUTTER - TOUCH_TARGET,
        w: continueMaxWidth,
        h: TOUCH_TARGET,
      },
    },
  }
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
