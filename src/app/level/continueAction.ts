import type { ContinueAction } from '../../domains/hud/index.ts'
import { es } from '../../i18n/es.ts'

// What the HUD's "Continuar" does. The stop's entry shows where it is before anything opens.
export const continueActionOf = ({
  allComplete,
  openNextLevel,
  openFarewell = null,
  target,
}: {
  allComplete: boolean
  // Null on the course's last level.
  openNextLevel: (() => void) | null
  // Null until the closing is finished and passed.
  openFarewell?: (() => void) | null
  target: { name: string; open: () => void } | null
}): ContinueAction => {
  if (allComplete)
    return openNextLevel
      ? { kind: 'next-level', onClick: openNextLevel }
      : { kind: 'done', onClick: openFarewell }
  if (!target) return { kind: 'none' }
  return { kind: 'continue', label: es.hud.continue(target.name), onClick: target.open }
}
