import { useEffect, useState } from 'react'
import { requestTour } from '../../tour/index.ts'
import { QUESTS_BUTTON_ID, QUEST_LOG_ID } from '../../quests/ui/index.ts'
import {
  Bot,
  Flag,
  Luggage,
  CircleHelp,
  Compass,
  Dumbbell,
  Layers,
  ListChecks,
  Loader2,
  Menu,
  Trophy,
} from 'lucide-react'
import { MenuItem } from '../../../components/ui/MenuItem.tsx'
import { es } from '../../../i18n/es.ts'
import { GAP, type HudMetrics } from '../../../shared/hud/metrics.ts'
import type { HudSurface } from '../application/useHudSurface.ts'
import { SettingsPanel } from './SettingsPanel.tsx'
import { HudFan } from './HudFan.tsx'
import { HUD_MENU_BUTTON_ID } from '../../../shared/hud/ids.ts'
import {
  BRUJULA_BUTTON_ID,
  CLOSING_BUTTON_ID,
  FAREWELL_BUTTON_ID,
  SUITCASE_BUTTON_ID,
  TRAINER_BUTTON_ID,
  TUTOR_BUTTON_ID,
  type BrujulaEntry,
  type ClosingEntry,
  type FarewellEntry,
  type SuitcaseEntry,
  type TrainerEntry,
  type TutorEntry,
} from './hudEntries.ts'
import { inset } from './inset.ts'

const ICON = { size: 22, strokeWidth: 2.25, 'aria-hidden': true } as const

// The top-left menu: where to go from the map.
export const HudMenu = ({
  metrics,
  surface,
  onOpenLevels,
  onToggleQuests,
  questsOpen,
  trainer,
  tutor,
  brujula,
  closing,
  farewell,
  suitcase,
  onShowWelcome,
}: {
  metrics: HudMetrics
  surface: HudSurface
  // Absent when the course has a single level.
  onOpenLevels?: () => void
  onToggleQuests: () => void
  questsOpen: boolean
  trainer: TrainerEntry | null
  tutor: TutorEntry | null
  brujula: BrujulaEntry | null
  closing: ClosingEntry | null
  farewell: FarewellEntry | null
  suitcase: SuitcaseEntry | null
  onShowWelcome: (() => void) | null
}) => {
  // Pressing the disabled button shows why, as text, for a few seconds.
  const [pressed, setPressed] = useState(false)
  useEffect(() => {
    if (!pressed) return
    const timer = window.setTimeout(() => setPressed(false), 4000)
    return () => window.clearTimeout(timer)
  }, [pressed])
  const cannotOpen = trainer?.mode === 'loading' || trainer?.mode === 'disabled'
  const reasonShown = Boolean(trainer?.note) && (trainer?.persistentNote || pressed)
  // Everything here leaves the menu.
  const leaving = (action: () => void) => () => {
    surface.close()
    action()
  }
  return (
    <HudFan
      id={HUD_MENU_BUTTON_ID}
      group="menu"
      surface={surface}
      label={es.hud.menu}
      shortLabel={es.hud.menuShort}
      icon={<Menu size={20} strokeWidth={3} aria-hidden />}
      listWidth={Math.min(metrics.fanWidth, 248)}
      panelWidth={metrics.fanWidth}
      maxHeight={metrics.menuMaxHeight}
      style={{ top: inset('top'), left: inset('left') }}
      surfaceStyle={{ left: 0, top: `calc(100% + ${GAP}px)` }}
    >
      {onOpenLevels && (
        <MenuItem
          icon={<Layers {...ICON} />}
          label={es.hud.levels}
          hint={es.hud.cards.levels}
          onClick={leaving(onOpenLevels)}
        />
      )}
      <MenuItem
        id={QUESTS_BUTTON_ID}
        icon={<ListChecks {...ICON} />}
        label={es.hud.quests}
        hint={es.hud.cards.quests}
        aria-expanded={questsOpen}
        aria-controls={QUEST_LOG_ID}
        onClick={leaving(onToggleQuests)}
      />
      {trainer && (
        <MenuItem
          id={TRAINER_BUTTON_ID}
          icon={
            trainer.mode === 'loading' ? (
              <Loader2 {...ICON} className="animate-spin" />
            ) : (
              <Dumbbell {...ICON} />
            )
          }
          label={es.hud.trainer}
          hint={trainer.note ?? es.hud.cards.trainer}
          note={reasonShown ? trainer.note : null}
          className="data-[disabled=true]:opacity-70"
          aria-disabled={cannotOpen}
          aria-busy={trainer.mode === 'loading'}
          data-disabled={cannotOpen}
          data-trainer-mode={trainer.mode}
          onClick={cannotOpen ? () => setPressed(true) : leaving(trainer.onOpen)}
        />
      )}
      {tutor?.kind === 'ready' && (
        <MenuItem
          id={TUTOR_BUTTON_ID}
          icon={<Bot {...ICON} />}
          label={es.hud.tutor}
          hint={es.hud.cards.tutor}
          onClick={leaving(tutor.onOpen)}
        />
      )}
      {tutor?.kind === 'not-enabled' && surface.panel === null && (
        <p role="note" className="px-3 py-2 text-sm font-semibold text-ink-soft">
          {es.hud.tutorNotEnabled}
        </p>
      )}
      {brujula && (
        <MenuItem
          id={BRUJULA_BUTTON_ID}
          icon={<Compass {...ICON} />}
          label={es.hud.brujula}
          hint={es.hud.cards.brujula}
          onClick={leaving(brujula.onOpen)}
        />
      )}
      {closing && (
        <MenuItem
          id={CLOSING_BUTTON_ID}
          icon={<Flag {...ICON} />}
          label={es.hud.closing}
          hint={es.hud.cards.closing}
          onClick={leaving(closing.onOpen)}
        />
      )}
      {farewell && (
        <MenuItem
          id={FAREWELL_BUTTON_ID}
          icon={<Trophy {...ICON} />}
          label={es.hud.farewell}
          hint={es.hud.cards.farewell}
          onClick={leaving(farewell.onOpen)}
        />
      )}
      {suitcase && (
        <MenuItem
          id={SUITCASE_BUTTON_ID}
          icon={<Luggage {...ICON} />}
          label={es.hud.suitcase(suitcase.count, suitcase.total)}
          hint={es.hud.cards.suitcase}
          onClick={leaving(suitcase.onOpen)}
        />
      )}
      <MenuItem
        icon={<CircleHelp {...ICON} />}
        label={es.tour.replayTitle}
        hint={es.tour.replayCard}
        onClick={leaving(requestTour)}
      />
      <SettingsPanel onShowWelcome={onShowWelcome && leaving(onShowWelcome)} />
    </HudFan>
  )
}
