import type { ReactNode } from 'react'
import type { MapViewKind } from '../../view3d/index.ts'
import { Box, Eye, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react'
import { MenuItem } from '../../../components/ui/MenuItem.tsx'
import { es } from '../../../i18n/es.ts'
import { GAP, TOUCH_TARGET, type HudMetrics } from '../../../shared/hud/metrics.ts'
import type { HudSurface } from '../application/useHudSurface.ts'
import { HudFan } from './HudFan.tsx'
import { HUD_TOOLS_BUTTON_ID } from '../../../shared/hud/ids.ts'
import { inset } from './inset.ts'

export interface HudToolsProps {
  // The 2D/3D switch; absent when the published map has no 3D view.
  view: { value: MapViewKind; onChange: (view: MapViewKind) => void } | null
  // Camera buttons, for 2D and 3D alike (the 3D page draws none). In 3D the
  // limits come from the page.
  zoom: {
    zoomIn: () => void
    zoomOut: () => void
    canZoomIn?: boolean
    canZoomOut?: boolean
  } | null
  // The music control (lazy-loaded), when the map has music.
  audio: ReactNode | null
  // Absent while the host owns fullscreen (its exit control is in the corner).
  onEnterFullscreen: (() => void) | null
}

const ICON = { size: 22, strokeWidth: 2.25, 'aria-hidden': true } as const
const zoomButton =
  'flex h-11 w-11 items-center justify-center text-ink hover:bg-sun-tint disabled:opacity-40'

// The bottom-right corner: the zoom, always at hand, and under it "Vista", with the 3D view,
// fullscreen and the music.
export const HudTools = ({
  metrics,
  surface,
  covered,
  view,
  zoom,
  audio,
  onEnterFullscreen,
}: HudToolsProps & {
  metrics: HudMetrics
  surface: HudSurface
  // An open bottom sheet is over it.
  covered: boolean
}) => {
  const hasView = Boolean(view || onEnterFullscreen || audio)
  const hidden = covered ? ({ visibility: 'hidden' } as const) : undefined
  return (
    <>
      {zoom && (
        <div
          role="group"
          aria-label={es.hud.zoom}
          data-hud-edge="right"
          // The guide points at it together with "Vista".
          data-tour="tools"
          inert={covered}
          className="border-soft pointer-events-auto absolute z-10 flex flex-col overflow-hidden rounded-md bg-surface"
          style={{
            ...hidden,
            right: inset('right'),
            bottom: hasView
              ? `calc(${inset('bottom')} + ${TOUCH_TARGET + GAP}px)`
              : inset('bottom'),
          }}
        >
          <button
            type="button"
            className={zoomButton}
            aria-label={es.canvas.zoomIn}
            title={es.hud.cards.zoomIn}
            disabled={zoom.canZoomIn === false}
            onClick={zoom.zoomIn}
          >
            <Plus size={22} strokeWidth={3} aria-hidden />
          </button>
          <button
            type="button"
            className={`${zoomButton} border-t-2 border-ink/15`}
            aria-label={es.canvas.zoomOut}
            title={es.hud.cards.zoomOut}
            disabled={zoom.canZoomOut === false}
            onClick={zoom.zoomOut}
          >
            <Minus size={22} strokeWidth={3} aria-hidden />
          </button>
        </div>
      )}
      {hasView && (
        <HudFan
          id={HUD_TOOLS_BUTTON_ID}
          group="tools"
          surface={surface}
          label={es.hud.tools}
          shortLabel={es.hud.toolsShort}
          iconOnly={metrics.compact}
          icon={<Eye size={20} strokeWidth={2.5} aria-hidden />}
          listWidth={Math.min(metrics.fanWidth, 248)}
          panelWidth={metrics.fanWidth}
          maxHeight={metrics.toolsMaxHeight}
          inert={covered}
          style={{ ...hidden, right: inset('right'), bottom: inset('bottom') }}
          // Beside the zoom, which stays at hand.
          surfaceStyle={{
            right: zoom ? TOUCH_TARGET + GAP : 0,
            bottom: `calc(100% + ${GAP}px)`,
          }}
        >
          {view && (
            <MenuItem
              icon={view.value === '2d' ? <Box {...ICON} /> : <MapIcon {...ICON} />}
              label={view.value === '2d' ? es.hud.view3d : es.hud.view2d}
              hint={view.value === '2d' ? es.hud.cards.view3d : es.hud.cards.view2d}
              onClick={() => {
                surface.close()
                view.onChange(view.value === '2d' ? '3d' : '2d')
              }}
            />
          )}
          {onEnterFullscreen && (
            <MenuItem
              icon={<Maximize2 {...ICON} />}
              label={es.embed.fullscreen}
              hint={es.hud.cards.fullscreen}
              onClick={() => {
                surface.close()
                onEnterFullscreen()
              }}
            />
          )}
          {/* No entry when the track cannot play. */}
          {audio}
        </HudFan>
      )}
    </>
  )
}
