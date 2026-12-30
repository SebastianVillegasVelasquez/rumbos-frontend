import type { ReactNode } from 'react'
import type { MapViewKind } from '../../view3d/index.ts'
import { Box, Map as MapIcon, Maximize2, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { IconButton } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { HudMetrics } from '../../../shared/hud/metrics.ts'
import { FanCard, HudFan } from './HudFan.tsx'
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

// The bottom-right fan: the camera, the view, fullscreen and the music.
export const HudTools = ({
  metrics,
  covered,
  view,
  zoom,
  audio,
  onEnterFullscreen,
}: HudToolsProps & {
  metrics: HudMetrics
  // An open bottom sheet is over it.
  covered: boolean
}) => (
  <HudFan
    id={HUD_TOOLS_BUTTON_ID}
    label={es.hud.tools}
    icon={<SlidersHorizontal size={18} strokeWidth={3} aria-hidden />}
    corner="bottom-right"
    edge="right"
    tour="tools"
    panelWidth={metrics.fanWidth}
    panelMaxHeight={metrics.toolsMaxHeight}
    inert={covered}
    style={{
      ...(covered && { visibility: 'hidden' }),
      right: inset('right'),
      bottom: inset('bottom'),
    }}
  >
    {({ close }) => (
      <>
        {zoom && (
          <>
            <FanCard
              tour="zoomIn"
              description={es.hud.cards.zoomIn}
              descriptionId="hud-zoom-in-what"
            >
              <IconButton
                variant="surface"
                aria-label={es.canvas.zoomIn}
                aria-describedby="hud-zoom-in-what"
                title={es.canvas.zoomIn}
                disabled={zoom.canZoomIn === false}
                onClick={zoom.zoomIn}
              >
                <Plus size={18} strokeWidth={3} aria-hidden />
              </IconButton>
            </FanCard>
            <FanCard
              tour="zoomOut"
              description={es.hud.cards.zoomOut}
              descriptionId="hud-zoom-out-what"
            >
              <IconButton
                variant="surface"
                aria-label={es.canvas.zoomOut}
                aria-describedby="hud-zoom-out-what"
                title={es.canvas.zoomOut}
                disabled={zoom.canZoomOut === false}
                onClick={zoom.zoomOut}
              >
                <Minus size={18} strokeWidth={3} aria-hidden />
              </IconButton>
            </FanCard>
          </>
        )}
        {view && (
          <FanCard
            tour="view"
            description={view.value === '2d' ? es.hud.cards.view3d : es.hud.cards.view2d}
            descriptionId="hud-view-what"
          >
            <IconButton
              variant="surface"
              aria-label={view.value === '2d' ? es.view3d.switchTo3d : es.view3d.switchTo2d}
              aria-describedby="hud-view-what"
              title={view.value === '2d' ? es.view3d.switchTo3d : es.view3d.switchTo2d}
              onClick={() => {
                close()
                view.onChange(view.value === '2d' ? '3d' : '2d')
              }}
            >
              {view.value === '2d' ? (
                <Box size={18} strokeWidth={2.5} aria-hidden />
              ) : (
                <MapIcon size={18} strokeWidth={2.5} aria-hidden />
              )}
            </IconButton>
          </FanCard>
        )}
        {onEnterFullscreen && (
          <FanCard
            tour="fullscreen"
            description={es.hud.cards.fullscreen}
            descriptionId="hud-fullscreen-what"
          >
            <IconButton
              variant="surface"
              aria-label={es.embed.fullscreen}
              aria-describedby="hud-fullscreen-what"
              title={es.embed.fullscreen}
              onClick={() => {
                close()
                onEnterFullscreen()
              }}
            >
              <Maximize2 size={18} strokeWidth={2.5} aria-hidden />
            </IconButton>
          </FanCard>
        )}
        {/* The lowest card: the music control, which leaves no card when the track cannot play. */}
        {audio && (
          <FanCard tour="music" description={es.hud.cards.music}>
            {audio}
          </FanCard>
        )}
      </>
    )}
  </HudFan>
)
