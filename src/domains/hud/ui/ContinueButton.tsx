import type { ContinueAction } from '../domain/continueAction.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import type { HudMetrics } from '../../../shared/hud/metrics.ts'
import { inset } from './inset.ts'

// "Continuar", or that the level is done. It is the way forward, so it never fades with the
// rest of the HUD, and it wears the color every step forward has.
export const ContinueButton = ({
  action: continueAction,
  metrics,
  covered,
}: {
  action: Exclude<ContinueAction, { kind: 'none' }>
  metrics: HudMetrics
  covered: boolean
}) => (
  <div
    className="pointer-events-none absolute z-10 flex justify-center"
    data-hud-edge="bottom"
    inert={covered}
    style={{
      ...(covered && { visibility: 'hidden' }),
      left: '50%',
      transform: 'translateX(-50%)',
      bottom: inset('bottom'),
      width: metrics.continueMaxWidth,
    }}
  >
    {continueAction.kind === 'done' && continueAction.onClick ? (
      <Button
        variant="surface"
        size="sm"
        className="pointer-events-auto max-w-full"
        onClick={continueAction.onClick}
      >
        <CheckCircle2 size={18} strokeWidth={2.5} aria-hidden className="shrink-0 text-leaf-dark" />
        <span className="min-w-0 truncate">{es.hud.levelDone}</span>
        <ArrowRight size={16} strokeWidth={3} aria-hidden className="shrink-0" />
      </Button>
    ) : continueAction.kind === 'done' ? (
      <p
        className="hud-chip border-soft inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-md bg-leaf-tint px-4 text-sm font-bold text-leaf-dark"
        role="status"
      >
        <CheckCircle2 size={18} strokeWidth={2.5} aria-hidden className="shrink-0" />
        <span className="min-w-0 truncate">{es.hud.levelDone}</span>
      </p>
    ) : (
      <Button
        variant="secondary"
        size="sm"
        data-tour="next"
        className="pointer-events-auto max-w-full"
        onClick={continueAction.onClick}
        aria-label={
          continueAction.kind === 'continue' ? continueAction.label : es.levels.goToNextLevel
        }
      >
        <span className="min-w-0 truncate">
          {continueAction.kind === 'continue'
            ? metrics.continueIconOnly
              ? es.hud.continueShort
              : continueAction.label
            : es.levels.goToNextLevel}
        </span>
        <ArrowRight size={16} strokeWidth={3} aria-hidden className="shrink-0" />
      </Button>
    )}
  </div>
)
