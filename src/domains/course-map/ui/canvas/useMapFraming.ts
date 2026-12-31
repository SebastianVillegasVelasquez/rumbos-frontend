import { useEffect, useRef, useState } from 'react'
import { toDesignSpace, type DesignSize } from '../../../../shared/coordinates.ts'
import type { MapFit, MapInitialView } from '../../../../shared/model/maps.ts'
import {
  BOTTOM_STRIP,
  bringIntoView,
  computeBaseScale,
  isPortraitPhoneSize,
  stopBox,
} from '../viewport/fit.ts'
import type { Size } from '../viewport/math.ts'
import type { ViewportController } from '../viewport/useViewportController.ts'

interface Stop {
  x: number
  y: number
  // The size of its skin, and the letters of its name.
  size: number
  name: string
}

// What the map shows when it opens, and again whenever its frame changes: fullscreen on or off,
// a phone turned, a window resized. What the student was looking at stays in the middle, at
// their zoom, and their next stop ends whole and over "Continuar".
export const useMapFraming = ({
  controller,
  size,
  fit,
  designSize,
  initialView,
  intro,
  editable,
  studentMap,
  next,
  first,
}: {
  controller: ViewportController
  size: Size
  fit: MapFit
  designSize: DesignSize
  initialView: MapInitialView | null
  intro: 'none' | 'flyin'
  editable: boolean
  studentMap: boolean
  next: Stop | null
  // Where a phone starts when nothing comes next.
  first: Stop | null
}) => {
  useEffect(() => {
    controller.setContentSize(designSize.width, designSize.height)
  }, [controller, designSize])

  // A stop at the foot of a map that fits its frame would stay under "Continuar": the camera
  // may leave that much room under the map.
  const nextY = studentMap && next ? next.y * designSize.height : null
  const nextRadius = next ? stopBox(next, 1).pin : 0
  useEffect(() => {
    controller.setKeepClear(
      nextY === null ? null : { bottom: nextY + nextRadius, strip: BOTTOM_STRIP }
    )
  }, [controller, nextY, nextRadius])

  // A student on a tall phone would see a thin strip of the map: it starts zoomed to
  // fill it, on the stop that comes next. "See the whole map" zooms back out.
  const isPortraitPhone = !editable && isPortraitPhoneSize(size)
  const [showsWholeMap, setShowsWholeMap] = useState(false)
  // The zoom that filled the phone, to know whether the student has changed it since.
  const filledZoomRef = useRef<number | null>(null)
  const frameNextStop = (): boolean => {
    const zoom =
      (size.height * 0.65) / (designSize.height * computeBaseScale(fit, size, designSize))
    const stop = next ?? first
    if (zoom <= 1.2 || !stop) return false
    const target = toDesignSpace({ x: stop.x, y: stop.y }, designSize)
    controller.flyTo(target.x, target.y, zoom, 0)
    filledZoomRef.current = controller.getGoal().zoomFactor
    return true
  }
  const toggleWholeMap = () => {
    if (showsWholeMap) frameNextStop()
    else controller.resetView()
    setShowsWholeMap(!showsWholeMap)
  }

  const keepNextInView = () => {
    if (!studentMap || !next) return
    const goal = controller.getGoal()
    const at = toDesignSpace({ x: next.x, y: next.y }, designSize)
    controller.moveTo(bringIntoView(goal, at, stopBox(next, goal.scale), size))
  }

  const framedRef = useRef(false)
  const wasPortraitPhoneRef = useRef(false)
  const framedSizeRef = useRef<Size | null>(null)
  const framedWidthRef = useRef(designSize.width)
  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) return
    // What the last frame showed, before its scale is gone.
    const seen = controller.getGoal()
    const base = computeBaseScale(fit, size, designSize)
    controller.setViewportSize(size.width, size.height)
    controller.setBaseScale(base)
    const previous = framedSizeRef.current ?? size
    framedSizeRef.current = size
    // The map may be a little wider in its new frame: the same place is further along.
    const widened = designSize.width / framedWidthRef.current
    framedWidthRef.current = designSize.width

    const turnedUpright = isPortraitPhone && !wasPortraitPhoneRef.current
    const turnedAway = !isPortraitPhone && wasPortraitPhoneRef.current
    wasPortraitPhoneRef.current = isPortraitPhone
    if (framedRef.current) {
      if (editable || previous === size) return
      const filled =
        filledZoomRef.current !== null && Math.abs(seen.zoomFactor - filledZoomRef.current) < 0.01
      if (turnedUpright || turnedAway) {
        controller.resetView(true)
        if (turnedUpright) frameNextStop()
        setShowsWholeMap(false)
      } else if (!(isPortraitPhone && filled && !showsWholeMap && frameNextStop())) {
        controller.flyTo(
          ((previous.width / 2 - seen.x) / seen.scale) * widened,
          (previous.height / 2 - seen.y) / seen.scale,
          seen.zoomFactor,
          0
        )
      }
      keepNextInView()
      return
    }
    framedRef.current = true
    if (isPortraitPhone && frameNextStop()) return
    if (!initialView) return
    // The map's saved view, once: later it would fight the student's own moves.
    const target = toDesignSpace({ x: initialView.x, y: initialView.y }, designSize)
    if (intro === 'flyin') {
      controller.resetView(true)
      controller.flyTo(target.x, target.y, initialView.zoom)
    } else {
      controller.flyTo(target.x, target.y, initialView.zoom, 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, designSize, fit])

  return { isPortraitPhone, showsWholeMap, toggleWholeMap }
}
