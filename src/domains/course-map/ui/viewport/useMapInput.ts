import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import { dominantAxis, normalizeWheelDelta } from '../viewport/math.ts'
import { useViewportController } from '../viewport/useViewportController.ts'
import type { RefObject } from 'react'

export const BACKGROUND_NODE_NAME = 'map-background'

export const MIN_ZOOM = 1
export const MAX_ZOOM = 3
export const ZOOM_STEP = 1.15
// Pinch-to-zoom (and some trackpad "zoom" gestures) arrive as ctrl/cmd+wheel
// with the pinch amount encoded in deltaY; this converts that into a
// per-event scale factor.
const WHEEL_ZOOM_SENSITIVITY = 0.0035
const ARROW_PAN_STEP = 80

const getTouchDistance = (touches: TouchList) =>
  Math.hypot(touches[1].clientX - touches[0].clientX, touches[1].clientY - touches[0].clientY)

// Single owner of wheel/pointer/touch/keyboard input, all funneled
// through the viewport controller - see viewport/useViewportController.ts.
export const useMapInput = ({
  containerRef,
  controller,
  primaryAxis,
  yieldsToPage,
  onPanStart,
}: {
  containerRef: RefObject<HTMLDivElement | null>
  controller: ReturnType<typeof useViewportController>
  // The axis the wheel moves.
  primaryAxis: 'x' | 'y'
  // One finger scrolls the page, not the map.
  yieldsToPage: boolean
  onPanStart: () => void
}) => {
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = container.getBoundingClientRect()
      const screenX = e.clientX - rect.left
      const screenY = e.clientY - rect.top

      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * WHEEL_ZOOM_SENSITIVITY)
        controller.zoomAt(screenX, screenY, factor)
        return
      }

      const { dx, dy } = normalizeWheelDelta(e, { width: rect.width, height: rect.height })
      const delta = dominantAxis(dx, dy) === 'x' ? dx : dy

      const secondaryAxis: 'x' | 'y' = primaryAxis === 'y' ? 'x' : 'y'
      const targetAxis = e.shiftKey ? secondaryAxis : primaryAxis
      const canPan = controller.canPan()
      if (!canPan[targetAxis]) return
      // Scroll semantics: a positive delta (scrolling "forward") moves
      // the stage the opposite way, revealing content further along.
      if (targetAxis === 'x') controller.panBy(-delta, 0)
      else controller.panBy(0, -delta)
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    return () => container.removeEventListener('wheel', onWheel)
  }, [containerRef, controller, primaryAxis])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const onKeyDown = (e: KeyboardEvent) => {
      const c = controller
      // Scroll semantics (matching the wheel handler): "down"/"right"
      // reveal further content, so the stage moves the opposite way.
      switch (e.key) {
        case 'ArrowUp':
          c.panBy(0, ARROW_PAN_STEP)
          break
        case 'ArrowDown':
          c.panBy(0, -ARROW_PAN_STEP)
          break
        case 'ArrowLeft':
          c.panBy(ARROW_PAN_STEP, 0)
          break
        case 'ArrowRight':
          c.panBy(-ARROW_PAN_STEP, 0)
          break
        case 'PageUp':
          c.panBy(0, container.clientHeight * 0.9)
          break
        case 'PageDown':
          c.panBy(0, -container.clientHeight * 0.9)
          break
        case 'Home':
          c.panBy(0, 1e6)
          break
        case 'End':
          c.panBy(0, -1e6)
          break
        case '+':
        case '=':
          c.setZoomFactor(
            c.getState().zoomFactor * ZOOM_STEP,
            container.clientWidth / 2,
            container.clientHeight / 2
          )
          break
        case '-':
          c.setZoomFactor(
            c.getState().zoomFactor / ZOOM_STEP,
            container.clientWidth / 2,
            container.clientHeight / 2
          )
          break
        case '0':
          c.resetView()
          break
        default:
          return
      }
      e.preventDefault()
    }

    container.addEventListener('keydown', onKeyDown)
    return () => container.removeEventListener('keydown', onKeyDown)
  }, [containerRef, controller])

  // Click-and-drag panning of empty canvas space, and two-finger pinch
  // zoom. Only starts when the gesture originates on the background image
  // or the Stage itself - a bubble's own Group intercepts the event first
  // when the gesture starts on a bubble, so this never fights bubble
  // dragging or the sidebar drop.
  const panRef = useRef<{ startX: number; startY: number } | null>(null)
  const pinchRef = useRef<{ distance: number; zoomFactor: number } | null>(null)

  const isBackgroundTarget = (target: Konva.Node) => {
    const stage = target.getStage()
    return target === stage || target.name() === BACKGROUND_NODE_NAME
  }

  const beginPan = (clientX: number, clientY: number) => {
    onPanStart()
    panRef.current = { startX: clientX, startY: clientY }
    if (containerRef.current) containerRef.current.style.cursor = 'grabbing'
  }

  const updatePan = (clientX: number, clientY: number) => {
    const pan = panRef.current
    if (!pan) return
    controller.panBy(clientX - pan.startX, clientY - pan.startY, { instant: true })
    panRef.current = { startX: clientX, startY: clientY }
  }

  const endPan = () => {
    if (!panRef.current) return
    panRef.current = null
    if (containerRef.current) containerRef.current.style.cursor = 'default'
  }

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isBackgroundTarget(e.target)) return
    beginPan(e.evt.clientX, e.evt.clientY)
  }

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!panRef.current) return
    updatePan(e.evt.clientX, e.evt.clientY)
  }

  const handleStageTouchStart = (e: Konva.KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length === 2) {
      pinchRef.current = {
        distance: getTouchDistance(e.evt.touches),
        zoomFactor: controller.getState().zoomFactor,
      }
      panRef.current = null
      return
    }
    if (yieldsToPage || e.evt.touches.length !== 1 || !isBackgroundTarget(e.target)) return
    beginPan(e.evt.touches[0].clientX, e.evt.touches[0].clientY)
  }

  const handleStageTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const container = containerRef.current
    if (e.evt.touches.length === 2 && pinchRef.current && container) {
      e.evt.preventDefault()
      const rect = container.getBoundingClientRect()
      const [t0, t1] = [e.evt.touches[0], e.evt.touches[1]]
      const midX = (t0.clientX + t1.clientX) / 2 - rect.left
      const midY = (t0.clientY + t1.clientY) / 2 - rect.top
      const distance = getTouchDistance(e.evt.touches)
      const factor = distance / pinchRef.current.distance
      controller.zoomAt(midX, midY, factor, { instant: true })
      pinchRef.current = { distance, zoomFactor: controller.getState().zoomFactor }
      return
    }
    if (!panRef.current || e.evt.touches.length !== 1) return
    e.evt.preventDefault()
    updatePan(e.evt.touches[0].clientX, e.evt.touches[0].clientY)
  }

  const handleStageTouchEnd = (e: Konva.KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length < 2) pinchRef.current = null
    endPan()
  }

  return {
    onMouseDown: handleStageMouseDown,
    onMouseMove: handleStageMouseMove,
    onMouseUp: endPan,
    onMouseLeave: endPan,
    onTouchStart: handleStageTouchStart,
    onTouchMove: handleStageTouchMove,
    onTouchEnd: handleStageTouchEnd,
  }
}
