import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import { sharedTicker } from '../../../../fx/ticker.ts'
import { useAnimationQuality } from '../../../../fx/quality.ts'
import { travelerTargetT } from '../../domain/path.ts'
import { pointAtT } from '../../../../fx/math/pointAtT.ts'
import { PATH } from '../../../../fx/constants.ts'
import { prefersReducedMotion } from './reducedMotion.ts'
import type { MapRoute } from './useMapRoute.ts'

// Connector path ("camino") animation: a slow "energy flow" dash offset
// on the whole path (faster/brighter on completed segments, via the
// separate overlay line below) plus, at high quality, a light dot
// traveling toward the "next" bubble. All driven off the shared ticker;
// skipped entirely when animated=false, quality is "off", or
// prefers-reduced-motion is set.
export const usePathAnimation = (
  animates: boolean,
  tier: ReturnType<typeof useAnimationQuality>['tier'],
  { pathVisualStates, pathPoints }: MapRoute
) => {
  const pathRef = useRef<Konva.Line>(null)
  const completedPathRef = useRef<Konva.Line>(null)
  const nextLineRef = useRef<Konva.Line>(null)
  const travelerRef = useRef<Konva.Circle>(null)
  useEffect(() => {
    const line = pathRef.current
    const completedLine = completedPathRef.current
    const traveler = travelerRef.current
    const stage = line?.getStage()
    if (!line || !stage) return
    const animated = animates && tier !== 'off' && !prefersReducedMotion()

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
  }, [animates, tier, pathVisualStates, pathPoints])
  return { pathRef, completedPathRef, nextLineRef, travelerRef }
}

export type PathRefs = ReturnType<typeof usePathAnimation>
