import type { ContinueAction } from '../../domains/hud/index.ts'
import { es } from '../../i18n/es.ts'

// What the HUD's "Continuar" does. Its first tap shows the activity; the second opens it.
export const continueActionOf = ({
  allComplete,
  openNextLevel,
  openFarewell = null,
  target,
  armed,
}: {
  allComplete: boolean
  // Null on the course's last level.
  openNextLevel: (() => void) | null
  // Null until the closing is finished and passed.
  openFarewell?: (() => void) | null
  target: { name: string; open: () => void; show: () => void } | null
  armed: boolean
}): ContinueAction => {
  if (allComplete)
    return openNextLevel
      ? { kind: 'next-level', onClick: openNextLevel }
      : { kind: 'done', onClick: openFarewell }
  if (!target) return { kind: 'none' }
  return armed
    ? { kind: 'continue', label: es.hud.open(target.name), onClick: target.open }
    : { kind: 'continue', label: es.hud.continue(target.name), onClick: target.show }
}
