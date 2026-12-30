import { useHostOverlayOpen } from '../../../shared/hostOverlay.ts'
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type Konva from 'konva'
import { konva, Stage, Layer, Image as KonvaImage, Line, Circle } from '../../../lib/konva.ts'
import useImage from 'use-image'
import { Hand, Minus, Plus, Scan, X } from 'lucide-react'
import {
  DEFAULT_DESIGN_HEIGHT,
  DESIGN_WIDTH,
  type MapCanvasProps,
} from './types/course-props.types.ts'
import {
  clampRelative,
  toDesignSpace,
  toRelativeSpace,
  type DesignSize,
} from '../../../shared/coordinates.ts'
import { dominantAxis, normalizeWheelDelta } from './viewport/math.ts'
import { useViewportController } from './viewport/useViewportController.ts'
import { sharedTicker } from '../../../fx/ticker.ts'
import BubbleVisual from './BubbleVisual.tsx'
import { HeatOverlay } from './HeatOverlay.tsx'
import { IconPickerPopover } from './IconPickerPopover.tsx'
import { defaultIconForModname, type IconKey, type RenderIconKey } from '../domain/icons.ts'
import { isContentBubble } from '../../../shared/model/content.ts'
import {
  deriveVisualState,
  nextIncompleteSequence,
  type VisualState,
} from '../domain/visualState.ts'
import { countsTowardProgress, progressCounts } from '../domain/progress.ts'
import { resolveSkin } from '../domain/resolveSkin.ts'
import type { RenderableBubble as BubbleModel } from '../../../shared/model/bubbles.ts'
import type { MapFit, MapSettings } from '../../../shared/model/maps.ts'
import { PortraitMapControls } from './PortraitMapControls.tsx'
import { es } from '../../../i18n/es.ts'
import { IconButton } from '../../../components/ui/Button.tsx'
import { useAnimationQuality } from '../../../fx/quality.ts'
import { useDataSaver } from '../../../fx/dataSaverStore.ts'
import { AmbientLayer } from '../../../fx/AmbientLayer.tsx'
import { SkyLayer } from '../../../fx/SkyLayer.tsx'
import { Suitcase } from '../../suitcase/ui/index.ts'
import { walkedTrail } from '../domain/trail.ts'
import { isSegmentComplete, travelerTargetT } from '../domain/path.ts'
import { pointAtT } from '../../../fx/math/pointAtT.ts'
import { COMPLETION, PATH, TRANSITIONS } from '../../../fx/constants.ts'

const DEFAULT_PATH_SETTINGS: MapSettings['path'] = {
  visible: true,
  style: 'dashed',
  color: null,
  animated: true,
}
const DEFAULT_AMBIENT_SETTINGS: MapSettings['ambient'] = { kind: 'none', intensity: 0 }

const PATH_DASH: Record<MapSettings['path']['style'], number[] | undefined> = {
  dashed: [PATH.dashLength, PATH.gapLength],
  dotted: [2, 7],
  solid: undefined,
}

const computeBaseScale = (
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

const isPortraitPhoneSize = ({ width, height }: { width: number; height: number }) =>
  width > 0 && width < 768 && height > width * 1.2

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const BACKGROUND_NODE_NAME = 'map-background'

const MIN_ZOOM = 1
const MAX_ZOOM = 3
const ZOOM_STEP = 1.15
// Pinch-to-zoom (and some trackpad "zoom" gestures) arrive as ctrl/cmd+wheel
// with the pinch amount encoded in deltaY; this converts that into a
// per-event scale factor.
const WHEEL_ZOOM_SENSITIVITY = 0.0035
const ARROW_PAN_STEP = 80

const getTouchDistance = (touches: TouchList) =>
  Math.hypot(touches[1].clientX - touches[0].clientX, touches[1].clientY - touches[0].clientY)

export const MapCanvas = ({
  backgroundUrl,
  bubbles,
  editable,
  touchGuard = false,
  ariaLabel,
  fit = 'fit-width',
  mapMode = 'explorative',
  initialView = null,
  intro = 'none',
  pathSettings = DEFAULT_PATH_SETTINGS,
  ambient = DEFAULT_AMBIENT_SETTINGS,
  skins = [],
  defaultSkinId = null,
  skinRules = [],
  onBubbleMove,
  onBubbleUpdate,
  onBubbleDelete,
  onActivityDrop,
  onContentDrop,
  onEditContent,
  onBubbleClick,
  getUnavailableReason,
  getModnameForBubble,
  getAvailability,
  getResolvedActivity,
  focusBubbleId,
  onFocusHandled,
  onViewportChange,
  onBubbleLayout,
  controlsRef,
  hideControls = false,
  compactGuard = false,
  homeView = null,
  onConfigureCompletion,
  heat,
  studentMap = false,
  celebrate = null,
}: MapCanvasProps) => {
  // Embedded on a touch screen the page keeps one-finger scrolling until the
  // person opts in to moving the map (see touchGuard).
  const [isCoarsePointer] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  )
  const [isMapGrabbed, setIsMapGrabbed] = useState(false)
  const guardsTouch = touchGuard && isCoarsePointer
  const yieldsToPage = guardsTouch && !isMapGrabbed
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const [viewport, setViewport] = useState({ x: 0, y: 0, scale: 1, zoomFactor: 1 })
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [background] = useImage(backgroundUrl)
  const [iconPickerBubbleId, setIconPickerBubbleId] = useState<string | null>(null)
  const [hoveredBubbleId, setHoveredBubbleId] = useState<string | null>(null)
  // The heat map's details stay on the bubble that was tapped, for touch screens
  // that have no hover.
  const [pinnedHeatId, setPinnedHeatId] = useState<string | null>(null)
  const [focusPulse, setFocusPulse] = useState<{ bubbleId: string; key: number } | null>(null)
  const pathRef = useRef<Konva.Line>(null)
  const completedPathRef = useRef<Konva.Line>(null)
  const travelerRef = useRef<Konva.Circle>(null)

  // The design-space canvas follows the background image's own aspect
  // ratio (width is always fixed; height adapts), falling back to the
  // default 16:9-ish aspect before the image has loaded.
  const designSize: DesignSize = useMemo(
    () => ({
      width: DESIGN_WIDTH,
      height:
        background && background.width > 0
          ? DESIGN_WIDTH * (background.height / background.width)
          : DEFAULT_DESIGN_HEIGHT,
    }),
    [background]
  )
  // Vertical is the primary scroll axis unless the fit mode can only move
  // horizontally (fit-height leaves no vertical room to pan).
  const primaryAxis: 'x' | 'y' = fit === 'fit-height' ? 'x' : 'y'
  const view = editable ? 'editor' : 'student'
  const nextSequence = useMemo(
    () =>
      nextIncompleteSequence(bubbles, (bubble) =>
        countsTowardProgress(bubble, getAvailability?.(bubble), view)
      ),
    [bubbles, getAvailability, view]
  )
  const { tier } = useAnimationQuality()
  // Data saver: no ambient particles.
  const { active: dataSaver } = useDataSaver()

  // Sequence order (not raw API order) is what the connector path and the
  // traveler dot follow.
  const sortedBubbles = useMemo(
    () => [...bubbles].sort((a, b) => a.sequence - b.sequence),
    [bubbles]
  )
  const sortedVisualStates = useMemo<VisualState[]>(
    () =>
      sortedBubbles.map((bubble) =>
        deriveVisualState({
          status: bubble.status,
          sequence: bubble.sequence,
          mode: mapMode,
          availability: getAvailability?.(bubble),
          view,
          tracked: bubble.tracked,
          informational: isContentBubble(bubble),
          nextIncompleteSequence: nextSequence,
        })
      ),
    [sortedBubbles, mapMode, getAvailability, view, nextSequence]
  )
  // A guided student map shows the walked trail and the next stop, nothing beyond.
  const shownBubbles = useMemo(() => {
    if (!studentMap || mapMode !== 'guided') return sortedBubbles
    const stateOf = new Map(sortedBubbles.map((bubble, i) => [bubble.id, sortedVisualStates[i]]))
    return walkedTrail(sortedBubbles, (bubble) => stateOf.get(bubble.id) ?? 'locked')
  }, [studentMap, mapMode, sortedBubbles, sortedVisualStates])
  // The path joins activities in order; content bubbles are information and sit
  // beside it.
  const pathIndexes = useMemo(() => {
    const shown = new Set(shownBubbles.map((bubble) => bubble.id))
    return sortedBubbles.flatMap((bubble, i) =>
      isContentBubble(bubble) || !shown.has(bubble.id) ? [] : [i]
    )
  }, [sortedBubbles, shownBubbles])
  const pathVisualStates = useMemo(
    () => pathIndexes.map((i) => sortedVisualStates[i]),
    [pathIndexes, sortedVisualStates]
  )
  const pathPoints = useMemo(
    () =>
      pathIndexes.flatMap((i) => {
        const p = toDesignSpace({ x: sortedBubbles[i].x, y: sortedBubbles[i].y }, designSize)
        return [p.x, p.y]
      }),
    [pathIndexes, sortedBubbles, designSize]
  )
  const visualStateById = useMemo(
    () => new Map(sortedBubbles.map((bubble, i) => [bubble.id, sortedVisualStates[i]])),
    [sortedBubbles, sortedVisualStates]
  )
  // The student map numbers its stops along the route and points at the next one.
  const orderById = useMemo(
    () =>
      new Map(
        sortedBubbles
          .filter((bubble) => !isContentBubble(bubble))
          .map((bubble, i) => [bubble.id, i + 1])
      ),
    [sortedBubbles]
  )
  const nextId = studentMap
    ? (sortedBubbles.find(
        (bubble) =>
          !isContentBubble(bubble) &&
          bubble.sequence === nextSequence &&
          visualStateById.get(bubble.id) !== 'locked' &&
          visualStateById.get(bubble.id) !== 'complete'
      )?.id ?? null)
    : null
  // The stretch of path that leads to it.
  const nextAt = pathIndexes.findIndex((i) => sortedBubbles[i].id === nextId)
  const nextSegment = nextAt > 0 ? pathPoints.slice((nextAt - 1) * 2, (nextAt + 1) * 2) : null
  const nextLineRef = useRef<Konva.Line>(null)
  const [showLevelComplete, setShowLevelComplete] = useState(false)
  const burstLayerRef = useRef<Konva.Layer>(null)
  const wasAllCompleteRef = useRef<boolean | null>(null)
  const overlayOpen = useHostOverlayOpen()

  // Stable for the component's lifetime (see useViewportController), so it
  // can be used directly in effects/handlers without a ref indirection.
  const controller = useViewportController({
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    onChange: setViewport,
  })

  const { x: stageX, y: stageY, scale, zoomFactor } = viewport

  useEffect(() => {
    if (!onViewportChange || scale <= 0 || designSize.width <= 0 || designSize.height <= 0) return
    const center = clampRelative({
      x: (size.width / 2 - stageX) / scale / designSize.width,
      y: (size.height / 2 - stageY) / scale / designSize.height,
    })
    onViewportChange({ x: center.x, y: center.y, zoom: zoomFactor })
  }, [onViewportChange, stageX, stageY, scale, zoomFactor, size, designSize])

  // Where each bubble is on screen, for the guided tour (see tour/bubbleLayout.ts).
  useEffect(() => {
    if (!onBubbleLayout) return
    const container = containerRef.current
    if (!container || scale <= 0 || designSize.width <= 0 || designSize.height <= 0) return
    onBubbleLayout({
      container,
      spots: shownBubbles.map((bubble) => {
        const at = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
        const skin = resolveSkin({
          bubbleSkinId: bubble.skinId,
          modname: getModnameForBubble?.(bubble),
          skinRules,
          defaultSkinId,
          skins,
        })
        return {
          id: bubble.id,
          state: visualStateById.get(bubble.id) ?? 'locked',
          x: stageX + at.x * scale,
          y: stageY + at.y * scale,
          r: (skin.size / 2) * scale,
        }
      }),
    })
  }, [
    onBubbleLayout,
    shownBubbles,
    visualStateById,
    stageX,
    stageY,
    scale,
    size,
    designSize,
    skins,
    skinRules,
    defaultSkinId,
    getModnameForBubble,
  ])
  useEffect(() => {
    if (!onBubbleLayout) return
    return () => onBubbleLayout({ container: null, spots: [] })
  }, [onBubbleLayout])

  // The Stage node is attached once it mounts; content size and base scale
  // react to the design size (background aspect ratio) and fit mode.
  useEffect(() => {
    controller.attachStage(stageRef.current)
    return () => controller.attachStage(null)
  }, [controller])

  useEffect(() => {
    controller.setContentSize(designSize.width, designSize.height)
    controller.setBaseScale(computeBaseScale(fit, size, designSize))
  }, [controller, designSize, fit, size])

  // A student on a tall phone would see a thin strip of the map: it starts zoomed to
  // fill it, on the stop that comes next. "See the whole map" zooms back out.
  const isPortraitPhone = !editable && isPortraitPhoneSize(size)
  const [showsWholeMap, setShowsWholeMap] = useState(false)
  const frameNextStop = (): boolean => {
    const zoom =
      (size.height * 0.65) / (designSize.height * computeBaseScale(fit, size, designSize))
    const next = sortedBubbles.find((b) => b.id === nextId) ?? sortedBubbles[0]
    if (zoom <= 1.2 || !next) return false
    const target = toDesignSpace({ x: next.x, y: next.y }, designSize)
    controller.flyTo(target.x, target.y, zoom, 0)
    return true
  }
  const toggleWholeMap = () => {
    if (showsWholeMap) frameNextStop()
    else controller.resetView()
    setShowsWholeMap(!showsWholeMap)
  }

  // Applies the map's saved initial view once, the first time the
  // viewport actually has a real size to fly within - never again after
  // that (so it doesn't fight the user's own panning/zooming later).
  const appliedInitialViewRef = useRef(false)
  const wasPortraitPhoneRef = useRef(false)
  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) return
    // Turning the phone, or the host resizing the frame, frames the map again.
    const turnedUpright = isPortraitPhone && !wasPortraitPhoneRef.current
    const turnedAway = !isPortraitPhone && wasPortraitPhoneRef.current
    wasPortraitPhoneRef.current = isPortraitPhone
    if (appliedInitialViewRef.current) {
      if (turnedUpright) frameNextStop()
      if (turnedAway) controller.resetView()
      if (turnedUpright || turnedAway) setShowsWholeMap(false)
      return
    }
    appliedInitialViewRef.current = true
    if (isPortraitPhone && frameNextStop()) return
    if (!initialView) return
    const target = toDesignSpace({ x: initialView.x, y: initialView.y }, designSize)
    if (intro === 'flyin') {
      controller.resetView(true)
      controller.flyTo(target.x, target.y, initialView.zoom)
    } else {
      controller.flyTo(target.x, target.y, initialView.zoom, 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, designSize])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setSize({ width, height })
      controller.setViewportSize(width, height)
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [controller])

  // One-shot: center the viewport on a bubble requested from the
  // activities overview panel and give it a brief highlight pulse.
  useEffect(() => {
    if (focusBubbleId == null) return
    const bubble = bubbles.find((b) => b.id === focusBubbleId)
    if (bubble) {
      const design = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
      controller.flyTo(design.x, design.y, controller.getState().zoomFactor)
      // One-shot imperative reaction to an external request (not
      // derived render state), so a direct setState here is correct.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFocusPulse({ bubbleId: focusBubbleId, key: Date.now() })
    }
    onFocusHandled?.()
    // Intentionally reacting only to focusBubbleId changing - bubbles are
    // read at trigger time, not tracked as a dep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusBubbleId])

  // Level completion celebration: fires only on an observed live
  // transition into "every bubble complete" (never on first load, via the
  // null-initialized ref), pulls the camera back to show the whole map,
  // and shows a brief banner plus a one-shot particle burst sized by
  // quality tier.
  useEffect(() => {
    // Nothing starts under a host overlay; on close this runs again and the
    // transition is seen as live (the ref still holds the earlier value).
    if (overlayOpen || bubbles.length === 0) return
    const allComplete = progressCounts(
      bubbles,
      (bubble) => getAvailability?.(bubble),
      view
    ).allComplete
    const wasAllComplete = wasAllCompleteRef.current
    wasAllCompleteRef.current = allComplete
    if (wasAllComplete === null || wasAllComplete || !allComplete) return
    if (tier === 'off' || prefersReducedMotion()) return

    controller.resetView()
    // One-shot imperative reaction to an observed live transition (not
    // derived render state), so a direct setState here is correct.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowLevelComplete(true)
    const hideTimeout = window.setTimeout(
      () => setShowLevelComplete(false),
      COMPLETION.bannerDurationMs
    )

    const burstLayer = burstLayerRef.current
    const count = COMPLETION.celebration[tier]
    if (burstLayer && count > 0) {
      const centerX = designSize.width / 2
      const centerY = designSize.height / 2
      const palette = ['#ffd866', '#7de3a8', '#5ed3dd', '#ffffff']
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3
        const distance = 120 + Math.random() * 180
        const particle = new konva.Circle({
          x: centerX,
          y: centerY,
          radius: 3 + Math.random() * 3,
          fill: palette[i % palette.length],
          opacity: 1,
          listening: false,
        })
        burstLayer.add(particle)
        new konva.Tween({
          node: particle,
          x: centerX + Math.cos(angle) * distance,
          y: centerY + Math.sin(angle) * distance,
          opacity: 0,
          duration: TRANSITIONS.burstDurationS,
          easing: konva.Easings.EaseOut,
          onFinish: () => particle.destroy(),
        }).play()
      }
    }

    return () => window.clearTimeout(hideTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bubbles, tier, overlayOpen])

  // Stand still while nobody can see the map move.
  const [suitcaseOpen, setSuitcaseOpen] = useState(false)
  useEffect(() => {
    sharedTicker.setHold('suitcase', suitcaseOpen)
    return () => sharedTicker.setHold('suitcase', false)
  }, [suitcaseOpen])
  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) =>
      sharedTicker.setHold('offscreen', !entry.isIntersecting)
    )
    observer.observe(container)
    return () => {
      observer.disconnect()
      sharedTicker.setHold('offscreen', false)
    }
  }, [])

  // A burst at each stop just completed, once the activity popup is gone.
  const celebratedRef = useRef(0)
  useEffect(() => {
    if (!celebrate || celebrate.key === celebratedRef.current || overlayOpen) return
    celebratedRef.current = celebrate.key
    const layer = burstLayerRef.current
    if (!layer || tier === 'off' || prefersReducedMotion()) return
    for (const bubble of bubbles) {
      if (bubble.activityId === null || !celebrate.cmids.includes(bubble.activityId)) continue
      const at = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2
        const particle = new konva.Circle({
          ...at,
          radius: 4,
          fill: ['#ffc425', '#1f6b4f', '#ffffff'][i % 3],
          listening: false,
        })
        layer.add(particle)
        new konva.Tween({
          node: particle,
          x: at.x + Math.cos(angle) * 80,
          y: at.y + Math.sin(angle) * 80,
          opacity: 0,
          duration: TRANSITIONS.burstDurationS,
          easing: konva.Easings.EaseOut,
          onFinish: () => particle.destroy(),
        }).play()
      }
    }
  }, [celebrate, overlayOpen, bubbles, designSize, tier])

  // Connector path ("camino") animation: a slow "energy flow" dash offset
  // on the whole path (faster/brighter on completed segments, via the
  // separate overlay line below) plus, at high quality, a light dot
  // traveling toward the "next" bubble. All driven off the shared ticker;
  // skipped entirely when animated=false, quality is "off", or
  // prefers-reduced-motion is set.
  useEffect(() => {
    const line = pathRef.current
    const completedLine = completedPathRef.current
    const traveler = travelerRef.current
    const stage = line?.getStage()
    if (!line || !stage) return
    const animated = pathSettings.animated && tier !== 'off' && !prefersReducedMotion()

    if (!animated) {
      line.dashOffset(0)
      completedLine?.dashOffset(0)
      traveler?.visible(false)
      return
    }

    const targetT = travelerTargetT(pathVisualStates)
    const showTraveler = tier === 'high' && targetT !== null && pathPoints.length >= 4

    const unsubscribe = sharedTicker.subscribe(stage, (frame) => {
      line.dashOffset(-(frame.time * PATH.flowSpeedPxPerMs) % (PATH.dashLength + PATH.gapLength))
      nextLineRef.current?.dashOffset(-(frame.time / 30) % 16)
      if (completedLine)
        completedLine.dashOffset(
          -(frame.time * PATH.flowSpeedPxPerMs * 1.6) % (PATH.dashLength + PATH.gapLength)
        )
      if (traveler && showTraveler && targetT !== null) {
        const loopT = ((frame.time % PATH.travelerPeriodMs) / PATH.travelerPeriodMs) * targetT
        const point = pointAtT(pathPoints, loopT)
        if (point) {
          traveler.visible(true)
          traveler.x(point.x)
          traveler.y(point.y)
        }
      } else {
        traveler?.visible(false)
      }
    })
    return unsubscribe
  }, [pathSettings.animated, tier, pathVisualStates, pathPoints])

  // Single owner of wheel/pointer/touch/keyboard input, all funneled
  // through the viewport controller - see viewport/useViewportController.ts.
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
  }, [controller, primaryAxis])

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
  }, [controller])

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
    setIconPickerBubbleId(null)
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

  const handleBubbleDragEnd = (bubbleId: string, pos: { x: number; y: number }) => {
    onBubbleMove?.(bubbleId, pos.x, pos.y)
  }

  const handleBubbleClick = (bubble: BubbleModel) => {
    if (heat?.has(bubble.id))
      setPinnedHeatId((current) => (current === bubble.id ? null : bubble.id))
    if (editable) {
      setIconPickerBubbleId((current) => (current === bubble.id ? null : bubble.id))
    } else {
      onBubbleClick?.(bubble)
    }
  }

  const unavailableReasonFor = (bubble: BubbleModel) =>
    editable ? null : (getUnavailableReason?.(bubble) ?? null)
  const iconFor = (bubble: BubbleModel): RenderIconKey | undefined => {
    if (bubble.icon) return bubble.icon
    if (isContentBubble(bubble)) return 'info'
    const modname = getModnameForBubble?.(bubble)
    return modname ? defaultIconForModname(modname) : undefined
  }
  const hoveredUnavailableBubble = bubbles.find((bubble) => bubble.id === hoveredBubbleId) ?? null
  const hoveredUnavailableReason = hoveredUnavailableBubble
    ? unavailableReasonFor(hoveredUnavailableBubble)
    : null

  const heatDetailBubble =
    heat && (heat.has(hoveredBubbleId ?? '') || heat.has(pinnedHeatId ?? ''))
      ? (bubbles.find(
          (bubble) =>
            bubble.id === (heat.has(hoveredBubbleId ?? '') ? hoveredBubbleId : pinnedHeatId)
        ) ?? null)
      : null
  const heatItems = heat
    ? bubbles.flatMap((bubble) => {
        const detail = heat.get(bubble.id)
        if (!detail) return []
        const skin = resolveSkin({
          bubbleSkinId: bubble.skinId,
          modname: getModnameForBubble?.(bubble),
          skinRules,
          defaultSkinId,
          skins,
        })
        const at = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
        return [{ id: bubble.id, x: at.x, y: at.y, radius: skin.size / 2, heat: detail }]
      })
    : []

  const handleIconSelect = (bubbleId: string, icon: IconKey) => {
    onBubbleUpdate?.(bubbleId, { icon })
    setIconPickerBubbleId(null)
  }

  const handleStatusSelect = (bubbleId: string, status: BubbleModel['status']) => {
    onBubbleUpdate?.(bubbleId, { status })
  }

  const handleDelete = (bubbleId: string) => {
    setIconPickerBubbleId(null)
    onBubbleDelete?.(bubbleId)
  }

  const iconPickerBubble = bubbles.find((bubble) => bubble.id === iconPickerBubbleId) ?? null

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!editable) return
    e.preventDefault()
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!editable) return
    e.preventDefault()
    const raw = e.dataTransfer.getData('application/json')
    if (!raw) return

    const payload = JSON.parse(raw) as { activityId?: number; kind?: string }
    const container = containerRef.current
    if (!container) return

    const rect = container.getBoundingClientRect()
    const design = controller.screenToContent(e.clientX - rect.left, e.clientY - rect.top)
    const relative = clampRelative(toRelativeSpace(design, designSize))

    if (payload.kind === 'content') onContentDrop?.(relative.x, relative.y)
    else if (typeof payload.activityId === 'number')
      onActivityDrop?.(payload.activityId, relative.x, relative.y)
  }

  const handleZoomButton = (factor: number) => {
    const container = containerRef.current
    if (!container) return
    controller.setZoomFactor(
      controller.getState().zoomFactor * factor,
      container.clientWidth / 2,
      container.clientHeight / 2
    )
  }

  const handleZoomReset = () => controller.resetView()

  useImperativeHandle(controlsRef, () => ({
    zoomIn: () => handleZoomButton(ZOOM_STEP),
    zoomOut: () => handleZoomButton(1 / ZOOM_STEP),
    resetToInitial: () => {
      if (!homeView) return controller.resetView()
      const target = toDesignSpace({ x: homeView.x, y: homeView.y }, designSize)
      controller.flyTo(target.x, target.y, homeView.zoom)
    },
  }))

  const lessons = studentMap
    ? sortedBubbles.flatMap((bubble, i) =>
        sortedVisualStates[i] === 'complete' && bubble.lessonText
          ? [
              {
                id: bubble.id,
                name: getResolvedActivity?.(bubble)?.name ?? null,
                text: bubble.lessonText,
              },
            ]
          : []
      )
    : []

  return (
    <div className="relative h-full w-full">
      {studentMap && (
        <Suitcase
          lessons={lessons}
          total={sortedBubbles.filter((bubble) => bubble.lessonText).length}
          open={suitcaseOpen}
          onOpenChange={setSuitcaseOpen}
          // Above the level pill, and above the touch guard's button when there is one.
          className={
            guardsTouch
              ? 'bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+7.75rem)]'
              : 'bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+4.5rem)]'
          }
        />
      )}
      {guardsTouch && (
        <button
          type="button"
          onClick={() => setIsMapGrabbed((grabbed) => !grabbed)}
          aria-pressed={isMapGrabbed}
          title={es.embed.moveMapHint}
          className="hud-dimmable border-strong absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md bg-surface px-3 text-sm font-bold text-ink shadow-md"
        >
          {isMapGrabbed ? (
            <X size={16} strokeWidth={2.5} aria-hidden />
          ) : (
            <Hand size={16} strokeWidth={2.5} aria-hidden />
          )}
          <span className={compactGuard ? 'sr-only' : undefined}>
            {isMapGrabbed ? es.embed.leaveMap : es.embed.moveMap}
          </span>
        </button>
      )}
      <div
        ref={containerRef}
        role="img"
        aria-label={ariaLabel ?? es.canvas.ariaLabel}
        tabIndex={0}
        className="relative h-full w-full overflow-hidden rounded-lg border border-ink/10 bg-surface-muted outline-none focus-visible:ring-2 focus-visible:ring-teal-dark [&::-webkit-scrollbar]:hidden"
        style={{
          // Only this viewport traps touches, and only while the map is in use.
          // Yielding to the page still lets two fingers pinch-zoom the map.
          touchAction: yieldsToPage ? 'pan-x pan-y' : 'none',
          overscrollBehavior: 'contain',
          scrollbarWidth: 'none',
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          x={stageX}
          y={stageY}
          scaleX={scale}
          scaleY={scale}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseUp={endPan}
          onMouseLeave={endPan}
          onTouchStart={handleStageTouchStart}
          onTouchMove={handleStageTouchMove}
          onTouchEnd={handleStageTouchEnd}
        >
          <Layer>
            <KonvaImage
              name={BACKGROUND_NODE_NAME}
              image={background}
              width={designSize.width}
              height={designSize.height}
            />
          </Layer>
          {studentMap && <SkyLayer designSize={designSize} tier={dataSaver ? 'off' : tier} />}
          <AmbientLayer
            kind={dataSaver ? 'none' : ambient.kind}
            intensity={ambient.intensity}
            designSize={designSize}
            tier={tier}
          />
          <Layer listening={false}>
            {pathSettings.visible && pathPoints.length >= 4 && (
              <>
                <Line
                  ref={pathRef}
                  points={pathPoints}
                  stroke={pathSettings.color ?? '#0e9aa7'}
                  strokeWidth={4}
                  dash={PATH_DASH[pathSettings.style]}
                  lineCap="round"
                  lineJoin="round"
                  opacity={0.55}
                />
                {pathVisualStates.some(
                  (state, i) => i > 0 && isSegmentComplete(pathVisualStates[i - 1], state)
                ) && (
                  <Line
                    ref={completedPathRef}
                    points={pathPoints.slice(
                      0,
                      (pathVisualStates.findLastIndex((state) => state === 'complete') + 1) * 2
                    )}
                    stroke={pathSettings.color ?? '#2fbf71'}
                    strokeWidth={4}
                    dash={PATH_DASH[pathSettings.style]}
                    lineCap="round"
                    lineJoin="round"
                    opacity={0.85}
                  />
                )}
                {nextSegment && (
                  <Line
                    ref={nextLineRef}
                    points={nextSegment}
                    stroke="#ffffff"
                    strokeWidth={5}
                    dash={[2, 14]}
                    lineCap="round"
                  />
                )}
                <Circle
                  ref={travelerRef}
                  radius={5}
                  fill="#ffffff"
                  shadowColor="#ffd866"
                  shadowBlur={8}
                  shadowOpacity={0.9}
                  visible={false}
                />
              </>
            )}
          </Layer>
          <Layer>
            {[...shownBubbles]
              .sort((a, b) => Number(a.id === nextId) - Number(b.id === nextId))
              .map((bubble) => {
                const modname = getModnameForBubble?.(bubble)
                const visualState = visualStateById.get(bubble.id) ?? 'locked'
                const skin = resolveSkin({
                  bubbleSkinId: bubble.skinId,
                  modname,
                  skinRules,
                  defaultSkinId,
                  skins,
                })
                return (
                  <BubbleVisual
                    key={bubble.id}
                    x={bubble.x}
                    y={bubble.y}
                    designSize={designSize}
                    visualState={visualState}
                    order={studentMap ? orderById.get(bubble.id) : undefined}
                    isNext={bubble.id === nextId}
                    skin={skin}
                    icon={iconFor(bubble)}
                    label={getResolvedActivity?.(bubble)?.name ?? bubble.content?.title}
                    draggable={editable}
                    warning={
                      editable &&
                      bubble.tracked === false &&
                      getAvailability?.(bubble) !== 'missing'
                    }
                    pulseKey={focusPulse?.bubbleId === bubble.id ? focusPulse.key : undefined}
                    onClick={
                      unavailableReasonFor(bubble) ? undefined : () => handleBubbleClick(bubble)
                    }
                    onHoverChange={(hovered) => setHoveredBubbleId(hovered ? bubble.id : null)}
                    onDragStart={() => setIconPickerBubbleId(null)}
                    onDragEnd={(pos) => handleBubbleDragEnd(bubble.id, pos)}
                  />
                )
              })}
          </Layer>
          {heat && (
            <Layer listening={false}>
              <HeatOverlay items={heatItems} />
            </Layer>
          )}
          <Layer ref={burstLayerRef} listening={false} />
        </Stage>
        {showLevelComplete && (
          <div
            role="status"
            className="border-strong pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-md bg-leaf-dark px-5 py-2.5 text-sm font-bold text-white shadow-sm"
          >
            {es.canvas.levelComplete}
          </div>
        )}
        {hoveredUnavailableBubble && hoveredUnavailableReason && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+40px)] border-hair whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-white"
            style={{
              left:
                stageX +
                toDesignSpace(
                  { x: hoveredUnavailableBubble.x, y: hoveredUnavailableBubble.y },
                  designSize
                ).x *
                  scale,
              top:
                stageY +
                toDesignSpace(
                  { x: hoveredUnavailableBubble.x, y: hoveredUnavailableBubble.y },
                  designSize
                ).y *
                  scale,
            }}
          >
            {hoveredUnavailableReason}
          </div>
        )}
        {heatDetailBubble && heat?.get(heatDetailBubble.id) && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-20 max-w-[min(20rem,calc(100%-1rem))] -translate-x-1/2 -translate-y-[calc(100%+48px)] border-hair rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-white"
            style={{
              left: Math.min(
                Math.max(
                  stageX + toDesignSpace(heatDetailBubble, designSize).x * scale,
                  size.width > 0 ? 100 : 0
                ),
                size.width > 0 ? size.width - 100 : Infinity
              ),
              top: stageY + toDesignSpace(heatDetailBubble, designSize).y * scale,
            }}
          >
            {getResolvedActivity?.(heatDetailBubble)?.name && (
              <span className="block font-bold">{getResolvedActivity(heatDetailBubble)?.name}</span>
            )}
            {heat.get(heatDetailBubble.id)?.detail}
          </div>
        )}
        {iconPickerBubble && (
          <IconPickerPopover
            key={iconPickerBubble.id}
            x={
              stageX +
              toDesignSpace({ x: iconPickerBubble.x, y: iconPickerBubble.y }, designSize).x * scale
            }
            y={
              stageY +
              toDesignSpace({ x: iconPickerBubble.x, y: iconPickerBubble.y }, designSize).y * scale
            }
            currentIcon={iconPickerBubble.icon ?? undefined}
            currentStatus={iconPickerBubble.status}
            lessonText={iconPickerBubble.lessonText}
            onLessonTextChange={(lessonText) =>
              onBubbleUpdate?.(iconPickerBubble.id, { lessonText })
            }
            availability={getAvailability?.(iconPickerBubble)}
            resolvedActivity={getResolvedActivity?.(iconPickerBubble) ?? null}
            onSelect={(icon) => handleIconSelect(iconPickerBubble.id, icon)}
            onStatusSelect={(status) => handleStatusSelect(iconPickerBubble.id, status)}
            onDelete={() => handleDelete(iconPickerBubble.id)}
            onClose={() => setIconPickerBubbleId(null)}
            skins={skins}
            currentSkinId={iconPickerBubble.skinId}
            onSkinSelect={(skinId) => onBubbleUpdate?.(iconPickerBubble.id, { skinId })}
            untracked={iconPickerBubble.tracked === false}
            onEditContent={
              isContentBubble(iconPickerBubble) && onEditContent
                ? () => {
                    setIconPickerBubbleId(null)
                    onEditContent(iconPickerBubble)
                  }
                : undefined
            }
            onConfigureCompletion={
              onConfigureCompletion ? () => onConfigureCompletion(iconPickerBubble) : undefined
            }
          />
        )}
      </div>
      {isPortraitPhone && (
        <PortraitMapControls showsWholeMap={showsWholeMap} onToggle={toggleWholeMap} />
      )}
      {!hideControls && (
        <div className="border-soft pointer-events-none absolute bottom-3 right-3 flex items-center gap-1 rounded-md bg-surface p-1">
          <IconButton
            onClick={() => handleZoomButton(1 / ZOOM_STEP)}
            aria-label={es.canvas.zoomOut}
            variant="ghost"
            className="pointer-events-auto"
          >
            <Minus size={18} strokeWidth={3} />
          </IconButton>
          <span className="pointer-events-auto min-w-[3rem] text-center text-xs font-bold text-ink">
            {Math.round(zoomFactor * 100)}%
          </span>
          <IconButton
            onClick={() => handleZoomButton(ZOOM_STEP)}
            aria-label={es.canvas.zoomIn}
            variant="ghost"
            className="pointer-events-auto"
          >
            <Plus size={18} strokeWidth={3} />
          </IconButton>
          <IconButton
            onClick={handleZoomReset}
            aria-label={es.canvas.fitToScreen}
            title={es.canvas.fitToScreen}
            variant="ghost"
            className="pointer-events-auto"
          >
            <Scan size={18} strokeWidth={2.5} />
          </IconButton>
        </div>
      )}
    </div>
  )
}
