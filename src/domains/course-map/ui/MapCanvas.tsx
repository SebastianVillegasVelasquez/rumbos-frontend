import type Konva from 'konva'
import { useImage } from '../../../lib/useImage.ts'
import BubbleVisual from './BubbleVisual.tsx'
import { lazy, Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Stage, Layer, Image as KonvaImage } from '../../../lib/konva.ts'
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
import { useViewportController } from './viewport/useViewportController.ts'
import { sharedTicker } from '../../../fx/ticker.ts'
import { HeatOverlay } from './HeatOverlay.tsx'
import { IconPickerPopover } from './IconPickerPopover.tsx'
import { defaultIconForModname, type IconKey, type RenderIconKey } from '../domain/icons.ts'
import { isContentBubble } from '../../../shared/model/content.ts'
import { badgeNameOf, badgeOf } from '../domain/badge.ts'
import { countsTowardProgress } from '../domain/progress.ts'
import { resolveSkin } from '../domain/resolveSkin.ts'
import type { RenderableBubble as BubbleModel } from '../../../shared/model/bubbles.ts'
import type { MapSettings } from '../../../shared/model/maps.ts'
import { PortraitMapControls } from './PortraitMapControls.tsx'
import { es } from '../../../i18n/es.ts'
import { useAnimationQuality } from '../../../fx/quality.ts'
import { useDataSaver } from '../../../fx/dataSaverStore.ts'
import { AmbientLayer } from '../../../fx/AmbientLayer.tsx'
import { SkyLayer } from '../../../fx/SkyLayer.tsx'
import { Suitcase } from '../../suitcase/ui/index.ts'
import { MapPath } from './canvas/MapPath.tsx'
import { StopButtons, type StopSpot } from './canvas/StopButtons.tsx'
import { stopLabel } from './canvas/stopLabel.ts'
import { TouchGuardButton } from './canvas/TouchGuardButton.tsx'
import { ZoomControls } from './canvas/ZoomControls.tsx'
import { useCelebrations } from './canvas/useCelebrations.ts'
import { useMapFraming } from './canvas/useMapFraming.ts'
import { useMapRoute } from './canvas/useMapRoute.ts'
import { usePathAnimation } from './canvas/usePathAnimation.ts'
import {
  labelFitsBelow,
  labelOffset,
  labelScale,
  nameHalfWidth,
  nameShift,
  NEXT_SCALE,
  onScreen,
  widenedDesign,
} from './viewport/fit.ts'
import {
  BACKGROUND_NODE_NAME,
  MAX_ZOOM,
  MIN_ZOOM,
  useMapInput,
  ZOOM_STEP,
} from './viewport/useMapInput.ts'

// Only the editor writes: the student's map does not carry the form.
const StopTextsDialog = lazy(() =>
  import('./StopTextsDialog.tsx').then((module) => ({ default: module.StopTextsDialog }))
)

// How long the map takes to come near a stop, or to go back.
const APPROACH_MS = 800
// The strips of the map under the HUD: a stop the keyboard reaches there is brought to the middle.
const HUD_STRIP = { top: 60, bottom: 130, side: 20 }

const DEFAULT_PATH_SETTINGS: MapSettings['path'] = {
  visible: true,
  style: 'dashed',
  color: null,
  animated: true,
}
const DEFAULT_AMBIENT_SETTINGS: MapSettings['ambient'] = { kind: 'none', intensity: 0 }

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
  holdCelebration = false,
  onOpenKeepsakes,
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
  const background = useImage(backgroundUrl)
  const [iconPickerBubbleId, setIconPickerBubbleId] = useState<string | null>(null)
  const [textsBubbleId, setTextsBubbleId] = useState<string | null>(null)
  const [hoveredBubbleId, setHoveredBubbleId] = useState<string | null>(null)
  // The stop the keyboard is on.
  const [focusedStopId, setFocusedStopId] = useState<string | null>(null)
  // The stop whose note was closed with Escape: it stays closed until another one is pointed at.
  const [closedNoteId, setClosedNoteId] = useState<string | null>(null)
  // The heat map's details stay on the bubble that was tapped, for touch screens
  // that have no hover.
  const [pinnedHeatId, setPinnedHeatId] = useState<string | null>(null)
  const [focusPulse, setFocusPulse] = useState<{ bubbleId: string; key: number } | null>(null)
  // The design-space canvas follows the background image's own aspect
  // ratio (width is always fixed; height adapts), falling back to the
  // default 16:9-ish aspect before the image has loaded.
  const naturalSize: DesignSize = useMemo(
    () => ({
      width: DESIGN_WIDTH,
      height:
        background && background.width > 0
          ? DESIGN_WIDTH * (background.height / background.width)
          : DEFAULT_DESIGN_HEIGHT,
    }),
    [background]
  )
  const designWidth =
    editable || fit === 'original' ? naturalSize.width : widenedDesign(naturalSize, size).width
  const designSize: DesignSize = useMemo(
    () => ({ width: designWidth, height: naturalSize.height }),
    [designWidth, naturalSize]
  )
  // Vertical is the primary scroll axis unless the fit mode can only move
  // horizontally (fit-height leaves no vertical room to pan).
  const primaryAxis: 'x' | 'y' = fit === 'fit-height' ? 'x' : 'y'
  const view = editable ? 'editor' : 'student'

  const { tier } = useAnimationQuality()
  // Data saver: no ambient particles.
  const { active: dataSaver } = useDataSaver()

  const route = useMapRoute({ bubbles, mapMode, studentMap, view, getAvailability, designSize })
  const { sortedBubbles, sortedVisualStates, shownBubbles, visualStateById, orderById, nextId } =
    route
  const skinOf = (bubble: BubbleModel) =>
    resolveSkin({
      bubbleSkinId: bubble.skinId,
      modname: getModnameForBubble?.(bubble),
      skinRules,
      defaultSkinId,
      skins,
    })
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

  const stopOf = (bubble: BubbleModel | undefined) =>
    bubble
      ? {
          x: bubble.x,
          y: bubble.y,
          size: skinOf(bubble).size,
          name: getResolvedActivity?.(bubble)?.name ?? bubble.content?.title ?? '',
        }
      : null
  const { isPortraitPhone, showsWholeMap, toggleWholeMap } = useMapFraming({
    controller,
    size,
    fit,
    designSize,
    initialView,
    intro,
    editable,
    studentMap,
    next: stopOf(sortedBubbles.find((bubble) => bubble.id === nextId)),
    first: stopOf(sortedBubbles[0]),
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      // Out of the layout while an activity is open: it comes back as it was.
      if (width > 0 && height > 0) setSize({ width, height })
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

  const { showLevelComplete, burstLayerRef } = useCelebrations({
    bubbles,
    getAvailability,
    view,
    tier,
    celebrate,
    holdCelebration,
    designSize,
    resetView: () => controller.resetView(),
  })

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

  const pathRefs = usePathAnimation(pathSettings.animated, tier, route)

  const input = useMapInput({
    containerRef,
    controller,
    primaryAxis,
    yieldsToPage,
    onPanStart: () => setIconPickerBubbleId(null),
  })

  const handleBubbleDragEnd = (bubbleId: string, pos: { x: number; y: number }) => {
    onBubbleMove?.(bubbleId, pos.x, pos.y)
  }

  const handleBubbleClick = (bubble: BubbleModel) => {
    if (heat?.has(bubble.id)) {
      setClosedNoteId(null)
      setPinnedHeatId((current) => (current === bubble.id ? null : bubble.id))
    }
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
  const pointedId = hoveredBubbleId ?? focusedStopId
  const hoveredUnavailableBubble =
    pointedId === closedNoteId ? null : (bubbles.find(({ id }) => id === pointedId) ?? null)
  const hoveredUnavailableReason = hoveredUnavailableBubble
    ? unavailableReasonFor(hoveredUnavailableBubble)
    : null

  const heatId = heat?.has(hoveredBubbleId ?? '') ? hoveredBubbleId : pinnedHeatId
  const heatDetailBubble =
    heat?.has(heatId ?? '') && heatId !== closedNoteId
      ? (bubbles.find((bubble) => bubble.id === heatId) ?? null)
      : null
  const noteId = hoveredUnavailableReason ? hoveredUnavailableBubble?.id : heatDetailBubble?.id
  useEffect(() => {
    if (!noteId) return
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setClosedNoteId(noteId)
      setPinnedHeatId(null)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [noteId])
  const heatItems = heat
    ? bubbles.flatMap((bubble) => {
        const detail = heat.get(bubble.id)
        if (!detail) return []
        const skin = skinOf(bubble)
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

  // Where the student had the map before a stop was brought near.
  const heldViewRef = useRef<ReturnType<typeof controller.getGoal> | null>(null)
  useImperativeHandle(controlsRef, () => ({
    approach: (bubbleId, at, zoom) => {
      const bubble = bubbles.find((item) => item.id === bubbleId)
      if (!bubble) return
      const goal = controller.getGoal()
      heldViewRef.current ??= goal
      const nearer = Math.min(Math.max(zoom, heldViewRef.current.zoomFactor), MAX_ZOOM)
      const scaleThen = (goal.scale / goal.zoomFactor) * nearer
      const stop = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
      controller.flyTo(
        stop.x + ((0.5 - at.x) * size.width) / scaleThen,
        stop.y + ((0.5 - at.y) * size.height) / scaleThen,
        nearer,
        APPROACH_MS
      )
    },
    release: () => {
      const held = heldViewRef.current
      heldViewRef.current = null
      if (!held) return
      controller.flyTo(
        (size.width / 2 - held.x) / held.scale,
        (size.height / 2 - held.y) / held.scale,
        held.zoomFactor,
        APPROACH_MS
      )
    },
    zoomIn: () => handleZoomButton(ZOOM_STEP),
    zoomOut: () => handleZoomButton(1 / ZOOM_STEP),
    resetToInitial: () => {
      if (!homeView) return controller.resetView()
      const target = toDesignSpace({ x: homeView.x, y: homeView.y }, designSize)
      controller.flyTo(target.x, target.y, homeView.zoom)
    },
  }))

  const nameScale = studentMap ? labelScale(scale) : 1
  // Where a bubble is over the canvas, for what hangs from it.
  const placeOf = (bubble: BubbleModel) => onScreen(bubble, designSize, viewport)

  // The student's stops as buttons, the ones the map shows and no other.
  const stopSpots: StopSpot[] = studentMap
    ? shownBubbles.map((bubble) => {
        const reason = unavailableReasonFor(bubble)
        return {
          id: bubble.id,
          ...placeOf(bubble),
          r: (skinOf(bubble).size / 2) * scale * (bubble.id === nextId ? NEXT_SCALE : 1),
          opens: reason === null,
          label: stopLabel({
            order: orderById.get(bubble.id),
            name: getResolvedActivity?.(bubble)?.name ?? bubble.content?.title,
            state: visualStateById.get(bubble.id) ?? 'locked',
            isNext: bubble.id === nextId,
            informational: isContentBubble(bubble),
            reason,
          }),
        }
      })
    : []
  const focusStop = (id: string) => {
    setFocusedStopId(id)
    const spot = stopSpots.find((item) => item.id === id)
    const bubble = bubbles.find((item) => item.id === id)
    if (!spot || !bubble) return
    const inSight =
      spot.x - spot.r >= HUD_STRIP.side &&
      spot.x + spot.r <= size.width - HUD_STRIP.side &&
      spot.y - spot.r >= HUD_STRIP.top &&
      spot.y + spot.r <= size.height - HUD_STRIP.bottom
    if (inSight) return
    const at = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
    controller.flyTo(at.x, at.y, controller.getState().zoomFactor)
  }

  const stopNameOf = (bubble: BubbleModel) =>
    getResolvedActivity?.(bubble)?.name ?? es.suitcase.untitled
  // One badge per stop that can be completed, won when Moodle says it is.
  const badges = studentMap
    ? sortedBubbles.flatMap((bubble, i) => {
        if (!countsTowardProgress(bubble, getAvailability?.(bubble), view)) return []
        const stop = stopNameOf(bubble)
        return [
          {
            key: bubble.id,
            title: badgeNameOf(bubble, stop),
            kind: 'badge' as const,
            kept: sortedVisualStates[i] === 'complete',
            badge: {
              ...badgeOf(bubble, orderById.get(bubble.id) ?? 1, getModnameForBubble?.(bubble)),
              stop,
              lesson: bubble.lessonText ?? null,
            },
          },
        ]
      })
    : []
  const textsBubble = bubbles.find((bubble) => bubble.id === textsBubbleId)

  return (
    <div className="relative h-full w-full">
      {/* Only where there is something to win: a map without tracked stops has none. */}
      {badges.length > 0 && (
        <Suitcase
          badges={badges}
          onOpenKeepsakes={onOpenKeepsakes}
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
        <TouchGuardButton
          isMapGrabbed={isMapGrabbed}
          onToggle={() => setIsMapGrabbed((grabbed) => !grabbed)}
          compactGuard={compactGuard}
        />
      )}
      <div
        ref={containerRef}
        role="group"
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
          {...input}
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
            <MapPath pathSettings={pathSettings} route={route} {...pathRefs} />
          </Layer>
          <Layer>
            {[...shownBubbles]
              .sort((a, b) => Number(a.id === nextId) - Number(b.id === nextId))
              .map((bubble) => {
                const visualState = visualStateById.get(bubble.id) ?? 'locked'
                const skin = skinOf(bubble)
                return (
                  <BubbleVisual
                    key={bubble.id}
                    x={bubble.x}
                    y={bubble.y}
                    designSize={designSize}
                    visualState={visualState}
                    order={studentMap ? orderById.get(bubble.id) : undefined}
                    isNext={bubble.id === nextId}
                    labelScale={nameScale}
                    labelAbove={
                      studentMap &&
                      !labelFitsBelow(
                        placeOf(bubble).y,
                        labelOffset(skin.size, bubble.id === nextId, nameScale),
                        scale,
                        size.height
                      )
                    }
                    labelShift={
                      studentMap && scale > 0
                        ? nameShift(
                            placeOf(bubble).x,
                            nameHalfWidth(stopOf(bubble)?.name ?? '', nameScale) * scale,
                            (skin.size / 2) * scale,
                            size.width
                          ) / scale
                        : 0
                    }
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
                    onHoverChange={(hovered) => {
                      setHoveredBubbleId(hovered ? bubble.id : null)
                      setClosedNoteId(null)
                    }}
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
        {studentMap && size.width > 0 && (
          <StopButtons
            stops={stopSpots}
            size={size}
            onOpen={(id) => {
              const bubble = bubbles.find((item) => item.id === id)
              if (bubble) handleBubbleClick(bubble)
            }}
            onFocus={focusStop}
            onBlur={() => {
              setFocusedStopId(null)
              setClosedNoteId(null)
            }}
          />
        )}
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
              left: placeOf(hoveredUnavailableBubble).x,
              top: placeOf(hoveredUnavailableBubble).y,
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
                Math.max(placeOf(heatDetailBubble).x, size.width > 0 ? 100 : 0),
                size.width > 0 ? size.width - 100 : Infinity
              ),
              top: placeOf(heatDetailBubble).y,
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
            x={placeOf(iconPickerBubble).x}
            y={placeOf(iconPickerBubble).y}
            currentIcon={iconPickerBubble.icon ?? undefined}
            currentStatus={iconPickerBubble.status}
            onEditTexts={() => {
              setIconPickerBubbleId(null)
              setTextsBubbleId(iconPickerBubble.id)
            }}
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
      {editable && textsBubble && (
        <Suspense fallback={null}>
          <StopTextsDialog
            bubble={textsBubble}
            badge={badgeOf(
              textsBubble,
              orderById.get(textsBubble.id) ?? 1,
              getModnameForBubble?.(textsBubble)
            )}
            activityName={stopNameOf(textsBubble)}
            onSave={(texts) => onBubbleUpdate?.(textsBubble.id, texts)}
            onClose={() => setTextsBubbleId(null)}
          />
        </Suspense>
      )}
      {isPortraitPhone && (
        <PortraitMapControls showsWholeMap={showsWholeMap} onToggle={toggleWholeMap} />
      )}
      {!hideControls && (
        <ZoomControls
          zoomFactor={zoomFactor}
          onZoomIn={() => handleZoomButton(ZOOM_STEP)}
          onZoomOut={() => handleZoomButton(1 / ZOOM_STEP)}
          onReset={() => controller.resetView()}
        />
      )}
    </div>
  )
}
