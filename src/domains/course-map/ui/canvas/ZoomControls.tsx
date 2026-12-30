import { Minus, Plus, Scan } from 'lucide-react'
import { es } from '../../../../i18n/es.ts'
import { IconButton } from '../../../../components/ui/Button.tsx'

export const ZoomControls = ({
  zoomFactor,
  onZoomIn,
  onZoomOut,
  onReset,
}: {
  zoomFactor: number
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
}) => (
  <div className="border-soft pointer-events-none absolute bottom-3 right-3 flex items-center gap-1 rounded-md bg-surface p-1">
    <IconButton
      onClick={onZoomOut}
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
      onClick={onZoomIn}
      aria-label={es.canvas.zoomIn}
      variant="ghost"
      className="pointer-events-auto"
    >
      <Plus size={18} strokeWidth={3} />
    </IconButton>
    <IconButton
      onClick={onReset}
      aria-label={es.canvas.fitToScreen}
      title={es.canvas.fitToScreen}
      variant="ghost"
      className="pointer-events-auto"
    >
      <Scan size={18} strokeWidth={2.5} />
    </IconButton>
  </div>
)
