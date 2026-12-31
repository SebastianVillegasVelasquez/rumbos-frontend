import { useHostOverlayOpen } from '../../../shared/hostOverlay.ts'
import { useEffect, useRef, useState } from 'react'
import type Konva from 'konva'
import {
  konva,
  Circle,
  Group,
  Image as KonvaImage,
  Line,
  RegularPolygon,
  Rect,
  Text,
} from '../../../lib/konva.ts'
import { useImage } from '../../../lib/useImage.ts'
import type { BubbleVisualProps } from './types/course-props.types.ts'
import { clampRelative, toDesignSpace, toRelativeSpace } from '../../../shared/coordinates.ts'
import { ICON_DATA_URIS_DARK, ICON_DATA_URIS_LIGHT, iconDataUri } from '../domain/icons.ts'
import { contrastingTextColor } from '../../../shared/color.ts'
import { resolveImageUrl } from '../../assets/index.ts'
import type { ImageSkin, ImageSkinState, SkinPalette } from '../../../shared/model/skins.ts'
import { sharedTicker } from '../../../fx/ticker.ts'
import { useAnimationQuality } from '../../../fx/quality.ts'
import { IDLE } from '../../../fx/constants.ts'
import { labelOffset } from './viewport/fit.ts'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const HOVER_SCALE = 1.12
const NEXT_SCALE = 1.25
const GOLD = '#ffc425'
const NAVY = '#12284a'
const HOP_MS = 1300
const PING_MS = 1600
const PULSE_SCALE = 1.3

const MUTED_FILL = '#8a94a6'

const PALETTE_STATE: Record<BubbleVisualProps['visualState'], keyof SkinPalette> = {
  locked: 'locked',
  available: 'available',
  untracked: 'available',
  next: 'available',
  inProgress: 'inProgress',
  complete: 'complete',
  teaser: 'locked',
  missing: 'locked',
  unknown: 'locked',
}

const IMAGE_STATE: Record<BubbleVisualProps['visualState'], ImageSkinState> = {
  locked: 'locked',
  available: 'available',
  untracked: 'available',
  next: 'next',
  inProgress: 'inProgress',
  complete: 'complete',
  teaser: 'locked',
  missing: 'locked',
  unknown: 'locked',
}

const isMuted = (state: BubbleVisualProps['visualState']) =>
  state === 'teaser' || state === 'missing' || state === 'unknown'

const ProceduralShape = ({
  shape,
  size,
  fill,
  isHovered,
}: {
  shape: 'circle' | 'hexagon' | 'badge' | 'pin'
  size: number
  fill: string
  isHovered: boolean
}) => {
  const radius = size / 2
  const shadowProps = {
    shadowColor: 'black',
    shadowBlur: isHovered ? 10 : 4,
    shadowOpacity: 0.25,
    shadowOffsetY: 2,
  }

  switch (shape) {
    case 'hexagon':
      return (
        <RegularPolygon
          sides={6}
          radius={radius}
          fill={fill}
          stroke="white"
          strokeWidth={3}
          {...shadowProps}
        />
      )
    case 'badge':
      return (
        <Rect
          x={-radius}
          y={-radius}
          width={size}
          height={size}
          cornerRadius={size * 0.28}
          fill={fill}
          stroke="white"
          strokeWidth={3}
          {...shadowProps}
        />
      )
    case 'pin':
      return (
        <Group>
          <Line
            points={[0, radius * 1.6, -radius * 0.55, radius * 0.25, radius * 0.55, radius * 0.25]}
            closed
            fill={fill}
            {...shadowProps}
          />
          <Circle
            y={-radius * 0.1}
            radius={radius * 0.85}
            fill={fill}
            stroke="white"
            strokeWidth={3}
          />
        </Group>
      )
    case 'circle':
    default:
      return <Circle radius={radius} fill={fill} stroke="white" strokeWidth={3} {...shadowProps} />
  }
}

// Renders either a ProceduralSkin (shape + palette + icon + label + idle/
// hover/pulse effects, all code-generated) or an ImageSkin (per-state
// uploaded art with a documented fallback chain). Used identically by the
// canvas, the skin gallery, and the skin studio preview.
const BubbleVisual = ({
  x,
  y,
  designSize,
  visualState,
  skin,
  icon,
  label,
  draggable,
  onClick,
  onHoverChange,
  onDragStart,
  onDragEnd,
  pulseKey,
  warning = false,
  order,
  isNext = false,
  labelAbove = false,
  labelScale = 1,
  labelShift = 0,
}: BubbleVisualProps) => {
  const { x: posX, y: posY } = toDesignSpace({ x, y }, designSize)
  const muted = isMuted(visualState)

  const groupRef = useRef<Konva.Group>(null)
  const ringRef = useRef<Konva.Circle>(null)
  const haloRef = useRef<Konva.Circle>(null)
  const [idlePhase] = useState(() => Math.random() * Math.PI * 2)
  const [isHovered, setIsHovered] = useState(false)
  const [isPulsing, setIsPulsing] = useState(false)
  const prevVisualStateRef = useRef(visualState)
  const prevPulseKeyRef = useRef(pulseKey)
  const isActionable =
    !muted &&
    (visualState === 'available' || visualState === 'next' || visualState === 'inProgress')
  const { tier } = useAnimationQuality()
  const animationsOff = tier === 'off'
  const overlayOpen = useHostOverlayOpen()
  const tweenDuration = (seconds: number) => (animationsOff ? 0 : seconds)

  // Cosmetic-only feedback: briefly pulse when a bubble transitions to
  // "complete". Driven purely by the resolved visual state - no new data,
  // and only on an observed live change (never on first mount, since the
  // ref starts equal to the initial visualState).
  // While a host overlay is open nothing new starts; the refs are left alone, so
  // a change that arrived meanwhile is seen as live (not first load) on close.
  useEffect(() => {
    if (overlayOpen) return
    if (prevVisualStateRef.current !== 'complete' && visualState === 'complete' && !animationsOff)
      setIsPulsing(true)
    prevVisualStateRef.current = visualState
  }, [visualState, animationsOff, overlayOpen])

  useEffect(() => {
    if (overlayOpen) return
    if (pulseKey !== undefined && pulseKey !== prevPulseKeyRef.current && !animationsOff)
      setIsPulsing(true)
    prevPulseKeyRef.current = pulseKey
  }, [pulseKey, animationsOff, overlayOpen])

  const idleEffect =
    animationsOff || tier === 'low'
      ? skin.kind === 'procedural' && skin.effects.idle !== 'none'
        ? 'breathe'
        : 'none'
      : skin.kind === 'procedural'
        ? skin.effects.idle
        : skin.effects.idle === 'breathe'
          ? 'breathe'
          : 'none'

  // Subtle idle loop (gentle scale/offset breathing) on bubbles the
  // student can still act on, piggybacking on the fx engine's single
  // shared ticker (viewport/ticker.ts) instead of a per-bubble timer.
  useEffect(() => {
    const group = groupRef.current
    const stage = group?.getStage()
    if (
      !isActionable ||
      isNext ||
      isHovered ||
      isPulsing ||
      !group ||
      !stage ||
      idleEffect === 'none' ||
      animationsOff
    ) {
      if (group) {
        group.scaleX(1)
        group.scaleY(1)
        group.offsetY(0)
      }
      return
    }

    const params =
      idleEffect === 'float' ? IDLE.float : idleEffect === 'pulse' ? IDLE.pulse : IDLE.breathe
    const unsubscribe = sharedTicker.subscribe(stage, (frame) => {
      const wave = (Math.sin((frame.time / params.periodMs) * (2 * Math.PI) + idlePhase) + 1) / 2 // 0..1
      if (idleEffect === 'float') {
        group.offsetY(-wave * params.amplitude)
      } else {
        const idleScale = 1 + wave * params.amplitude
        group.scaleX(idleScale)
        group.scaleY(idleScale)
      }
    })

    return () => {
      unsubscribe()
      group.scaleX(1)
      group.scaleY(1)
      group.offsetY(0)
    }
  }, [isActionable, isNext, isHovered, isPulsing, idlePhase, idleEffect, animationsOff])

  // The next stop hops, with a gold ring spreading from it.
  useEffect(() => {
    const group = groupRef.current
    const halo = haloRef.current
    const stage = group?.getStage()
    if (!isNext || !group || !halo || !stage || animationsOff || prefersReducedMotion()) return
    const radius = skin.size / 2
    const unsubscribe = sharedTicker.subscribe(stage, (frame) => {
      const hop = Math.sin(((frame.time % HOP_MS) / HOP_MS) * Math.PI)
      group.offsetY(hop * 10)
      const ping = (frame.time % PING_MS) / PING_MS
      halo.radius(radius * (1 + ping))
      halo.opacity(1 - ping)
    })
    return () => {
      unsubscribe()
      group.offsetY(0)
      halo.radius(radius * 1.45)
      halo.opacity(1)
    }
  }, [isNext, animationsOff, skin.size])

  // A locked stop on the student map answers a tap with a shake.
  const shake = () => {
    const group = groupRef.current
    if (!group || animationsOff || prefersReducedMotion()) return
    const to = (x: number, onFinish?: () => void) =>
      new konva.Tween({ node: group, x, duration: 0.07, onFinish }).play()
    to(posX - 7, () => to(posX + 7, () => to(posX)))
  }
  const press = onClick ?? (order !== undefined && visualState === 'locked' ? shake : undefined)

  useEffect(() => {
    if (!isHovered) return
    const group = groupRef.current
    if (!group) return
    const tween = new konva.Tween({
      node: group,
      scaleX: HOVER_SCALE,
      scaleY: HOVER_SCALE,
      duration: tweenDuration(0.12),
      easing: konva.Easings.EaseOut,
    })
    tween.play()
    return () => tween.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHovered])

  const glowColor =
    skin.kind === 'procedural' ? skin.palette[PALETTE_STATE[visualState]].glow : '#2fbf71'

  useEffect(() => {
    if (!isPulsing) return
    const group = groupRef.current
    const ring = ringRef.current
    if (!group || !ring) return

    const baseRadius = skin.kind === 'procedural' ? skin.size / 2 : skin.size / 2
    ring.radius(baseRadius)
    ring.opacity(0.8)
    const ringTween = new konva.Tween({
      node: ring,
      radius: baseRadius * 1.8,
      opacity: 0,
      duration: 0.5,
      easing: konva.Easings.EaseOut,
      onFinish: () => setIsPulsing(false),
    })
    ringTween.play()

    const bounceOut = new konva.Tween({
      node: group,
      scaleX: PULSE_SCALE,
      scaleY: PULSE_SCALE,
      duration: 0.15,
      easing: konva.Easings.EaseOut,
      onFinish: () => {
        new konva.Tween({
          node: group,
          scaleX: isHovered ? HOVER_SCALE : 1,
          scaleY: isHovered ? HOVER_SCALE : 1,
          duration: 0.25,
          easing: konva.Easings.EaseOut,
        }).play()
      },
    })
    bounceOut.play()

    return () => {
      ringTween.destroy()
      bounceOut.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPulsing])

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    const relative = toRelativeSpace({ x: e.target.x(), y: e.target.y() }, designSize)
    onDragEnd?.(clampRelative(relative))
  }

  const handleMouseEnter = (e: Konva.KonvaEventObject<MouseEvent>) => {
    setIsHovered(true)
    onHoverChange?.(true)
    const stage = e.target.getStage()
    if (stage) stage.container().style.cursor = draggable || onClick ? 'pointer' : 'default'
  }

  const handleMouseLeave = (e: Konva.KonvaEventObject<MouseEvent>) => {
    setIsHovered(false)
    onHoverChange?.(false)
    const group = groupRef.current
    if (group && !isPulsing) {
      new konva.Tween({
        node: group,
        scaleX: 1,
        scaleY: 1,
        duration: tweenDuration(0.12),
        easing: konva.Easings.EaseOut,
      }).play()
    }
    const stage = e.target.getStage()
    if (stage) stage.container().style.cursor = 'default'
  }

  const showLabel =
    label && (skin.label.mode === 'always' || (skin.label.mode === 'hover' && isHovered))

  const nameOffset = labelOffset(skin.size, isNext, labelScale)
  // Art that stands on its point reaches twice as high over it.
  const standsUp = skin.kind !== 'procedural' && skin.anchor === 'bottom'
  const nameY = labelAbove ? -nameOffset - (standsUp ? skin.size / 2 : 0) : nameOffset

  return (
    <Group
      ref={groupRef}
      x={posX}
      y={posY}
      draggable={draggable}
      onClick={press}
      onTap={press}
      onDragStart={onDragStart}
      onDragEnd={handleDragEnd}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      opacity={muted ? 0.55 : 1}
    >
      {visualState === 'missing' && (
        <Circle
          radius={(skin.size / 2) * 1.25}
          stroke="#c23b3b"
          strokeWidth={2.5}
          dash={[6, 5]}
          listening={false}
        />
      )}
      {isPulsing && (
        <Circle
          ref={ringRef}
          radius={skin.size / 2}
          stroke={glowColor}
          strokeWidth={4}
          listening={false}
        />
      )}
      {isNext && (
        <Circle
          ref={haloRef}
          radius={(skin.size / 2) * 1.45}
          stroke={GOLD}
          strokeWidth={5}
          listening={false}
        />
      )}
      <Group scaleX={isNext ? NEXT_SCALE : 1} scaleY={isNext ? NEXT_SCALE : 1}>
        {skin.kind === 'procedural' ? (
          <ProceduralBody
            skin={skin}
            visualState={visualState}
            icon={icon}
            isHovered={isHovered}
            muted={muted}
            mark={
              order === undefined ? undefined : visualState === 'complete' ? '★' : String(order)
            }
            gold={isNext}
          />
        ) : (
          <ImageBody skin={skin} visualState={visualState} isHovered={isHovered} />
        )}
        {skin.kind !== 'procedural' && order !== undefined && (
          <Group
            x={-skin.size * 0.32}
            y={skin.anchor === 'bottom' ? -skin.size * 0.86 : -skin.size * 0.36}
            listening={false}
          >
            <Circle radius={13} fill={isNext ? GOLD : NAVY} stroke="white" strokeWidth={2} />
            <Text
              text={String(order)}
              fontSize={13}
              fontStyle="900"
              fill={isNext ? NAVY : 'white'}
              width={26}
              height={26}
              offsetX={13}
              offsetY={13}
              align="center"
              verticalAlign="middle"
            />
          </Group>
        )}
      </Group>
      {warning && (
        // A triangle with an exclamation mark, so it reads without color.
        <Group x={(skin.size / 2) * 0.8} y={(-skin.size / 2) * 0.8} listening={false}>
          <RegularPolygon sides={3} radius={15} fill="#ffb703" stroke="#12284a" strokeWidth={2.5} />
          <Text
            text="!"
            fontSize={16}
            fontStyle="bold"
            fill="#12284a"
            x={-4}
            y={-9}
            width={8}
            align="center"
            listening={false}
          />
        </Group>
      )}
      {(showLabel || (isNext && label)) && (
        <Group x={labelShift} y={nameY} scaleX={labelScale} scaleY={labelScale} listening={false}>
          <Rect
            x={-label!.length * 3.4 - 8}
            width={label!.length * 6.8 + 16}
            height={22}
            offsetY={11}
            cornerRadius={11}
            fill="rgba(30,42,74,0.9)"
          />
          <Text
            text={label}
            fontSize={12}
            fontStyle="600"
            fill="white"
            width={label!.length * 6.8 + 16}
            offsetX={label!.length * 3.4}
            offsetY={6}
            align="center"
          />
        </Group>
      )}
    </Group>
  )
}

const ProceduralBody = ({
  skin,
  visualState,
  icon,
  isHovered,
  muted,
  mark,
  gold,
}: {
  skin: Extract<BubbleVisualProps['skin'], { kind: 'procedural' }>
  visualState: BubbleVisualProps['visualState']
  icon: BubbleVisualProps['icon']
  isHovered: boolean
  muted: boolean
  // On the student map the stop shows its number (a star once done) instead of the icon.
  mark?: string
  gold: boolean
}) => {
  const paletteEntry = skin.palette[PALETTE_STATE[visualState]]
  const fill = gold ? GOLD : muted ? MUTED_FILL : paletteEntry.fill
  const iconColor = gold
    ? NAVY
    : skin.icon.color === 'auto'
      ? contrastingTextColor(fill)
      : skin.icon.color
  const isDarkIcon = iconColor !== 'white' && iconColor.toLowerCase() !== '#ffffff'
  const resolvedIcon =
    skin.icon.mode === 'none'
      ? undefined
      : skin.icon.mode === 'preset'
        ? (skin.icon.preset ?? undefined)
        : icon
  const customUri = resolvedIcon ? iconDataUri(resolvedIcon, iconColor) : null
  const fallbackUri = resolvedIcon
    ? (isDarkIcon ? ICON_DATA_URIS_DARK : ICON_DATA_URIS_LIGHT)[resolvedIcon]
    : undefined
  const iconImage = useImage(customUri ?? fallbackUri ?? '')
  const iconSize = skin.size * 0.47

  return (
    <>
      <Circle
        radius={skin.size / 2 + 3}
        fillRadialGradientStartPoint={{ x: -skin.size * 0.13, y: -skin.size * 0.16 }}
        fillRadialGradientStartRadius={0}
        fillRadialGradientEndPoint={{ x: 0, y: 0 }}
        fillRadialGradientEndRadius={skin.size * 0.6}
        fillRadialGradientColorStops={[0, 'rgba(255,255,255,0.35)', 1, 'rgba(255,255,255,0)']}
        listening={false}
      />
      <ProceduralShape shape={skin.shape} size={skin.size} fill={fill} isHovered={isHovered} />
      {mark ? (
        <Text
          text={mark}
          fontSize={skin.size * 0.45}
          fontStyle="900"
          fill={iconColor}
          width={skin.size}
          height={skin.size}
          offsetX={skin.size / 2}
          offsetY={skin.size / 2}
          align="center"
          verticalAlign="middle"
          listening={false}
        />
      ) : resolvedIcon && iconImage ? (
        <KonvaImage
          image={iconImage}
          width={iconSize}
          height={iconSize}
          offsetX={iconSize / 2}
          offsetY={iconSize / 2}
          listening={false}
        />
      ) : resolvedIcon ? (
        <Text
          text="?"
          fontSize={iconSize * 0.8}
          fill={iconColor}
          width={iconSize * 2}
          height={iconSize * 2}
          offsetX={iconSize}
          offsetY={iconSize}
          align="center"
          verticalAlign="middle"
          listening={false}
        />
      ) : null}
      {visualState === 'complete' && !muted && !mark && (
        <Group x={skin.size * 0.32} y={-skin.size * 0.32} listening={false}>
          <Circle radius={10} fill="white" stroke={skin.palette.complete.fill} strokeWidth={2} />
          <Line
            points={[-4, 0, -1, 3.5, 5, -4]}
            stroke={skin.palette.complete.fill}
            strokeWidth={2.4}
            lineCap="round"
            lineJoin="round"
          />
        </Group>
      )}
      {visualState === 'locked' && muted === false && skin.effects.ring && (
        <Circle
          radius={skin.size / 2 + 5}
          stroke={paletteEntry.accent}
          strokeWidth={1.5}
          opacity={0.5}
          listening={false}
        />
      )}
    </>
  )
}

const ImageBody = ({
  skin,
  visualState,
  isHovered,
}: {
  skin: ImageSkin
  visualState: BubbleVisualProps['visualState']
  isHovered: boolean
}) => {
  const stateKey = IMAGE_STATE[visualState]
  const hoverAssetId = isHovered ? skin.states.hover : null
  const assetId = hoverAssetId ?? skin.states[stateKey] ?? skin.states.available
  const image = useImage(assetId ? resolveImageUrl(`/assets/${assetId}`) : '')
  const desaturate = stateKey === 'locked' && !skin.states.locked
  const size = skin.size

  return (
    <>
      {image && (
        <KonvaImage
          image={image}
          width={size}
          height={size}
          offsetX={size / 2}
          offsetY={skin.anchor === 'bottom' ? size : size / 2}
          opacity={desaturate ? 0.55 : 1}
          listening={false}
        />
      )}
      {stateKey === 'locked' && (
        <Group
          x={size * 0.28}
          y={size * (skin.anchor === 'bottom' ? -0.86 : -0.36)}
          listening={false}
        >
          <Circle radius={11} fill="#5b6478" stroke="white" strokeWidth={2} />
          <Rect x={-5} y={-1} width={10} height={8} cornerRadius={1.5} fill="white" />
          <Line
            points={[-3.5, -1, -3.5, -4, 0, -6, 3.5, -4, 3.5, -1]}
            stroke="white"
            strokeWidth={1.6}
            lineCap="round"
          />
        </Group>
      )}
      {stateKey === 'complete' && (
        <Group
          x={size * 0.28}
          y={size * (skin.anchor === 'bottom' ? -0.86 : -0.36)}
          listening={false}
        >
          <Circle radius={11} fill="white" stroke="#178049" strokeWidth={2} />
          <Line
            points={[-4, 0, -1, 3.5, 5, -4]}
            stroke="#178049"
            strokeWidth={2.2}
            lineCap="round"
            lineJoin="round"
          />
        </Group>
      )}
    </>
  )
}

export default BubbleVisual
