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
import { IconButton } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { HudMetrics } from '../../../shared/hud/metrics.ts'
import { SettingsPopover } from './SettingsPopover.tsx'
import { FanCard, HudFan } from './HudFan.tsx'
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

// The top-left fan: where to go from the map.
export const HudMenu = ({
  metrics,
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
  return (
    <HudFan
      id={HUD_MENU_BUTTON_ID}
      label={es.hud.menu}
      icon={<Menu size={18} strokeWidth={3} aria-hidden />}
      corner="top-left"
      edge="left"
      tour="menu"
      panelWidth={metrics.fanWidth}
      panelMaxHeight={metrics.menuMaxHeight}
      style={{ top: inset('top'), left: inset('left') }}
    >
      {({ close }) => (
        <>
          {onOpenLevels && (
            <FanCard
              tour="levels"
              description={es.hud.cards.levels}
              descriptionId="hud-levels-what"
            >
              <IconButton
                variant="surface"
                aria-label={es.hud.levels}
                aria-describedby="hud-levels-what"
                title={es.hud.levels}
                onClick={() => {
                  close()
                  onOpenLevels()
                }}
              >
                <Layers size={18} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </FanCard>
          )}
          <FanCard tour="quests" description={es.hud.cards.quests} descriptionId="hud-quests-what">
            <IconButton
              variant="surface"
              id={QUESTS_BUTTON_ID}
              aria-label={es.hud.quests}
              aria-describedby="hud-quests-what"
              aria-expanded={questsOpen}
              aria-controls={QUEST_LOG_ID}
              title={es.hud.quests}
              onClick={() => {
                close()
                onToggleQuests()
              }}
            >
              <ListChecks size={18} strokeWidth={2.5} aria-hidden />
            </IconButton>
          </FanCard>
          {trainer && (
            <FanCard
              tour="trainer"
              description={reasonShown && trainer.note ? trainer.note : es.hud.cards.trainer}
              descriptionId={`${TRAINER_BUTTON_ID}-what`}
              live
            >
              <IconButton
                variant="surface"
                className="data-[disabled=true]:opacity-60"
                id={TRAINER_BUTTON_ID}
                aria-label={es.hud.trainer}
                aria-disabled={cannotOpen}
                aria-busy={trainer.mode === 'loading'}
                aria-describedby={
                  trainer.note ? `${TRAINER_BUTTON_ID}-why` : `${TRAINER_BUTTON_ID}-what`
                }
                data-disabled={cannotOpen}
                data-trainer-mode={trainer.mode}
                title={trainer.note ?? es.hud.trainer}
                onClick={() => {
                  if (cannotOpen) {
                    setPressed(true)
                    return
                  }
                  close()
                  trainer.onOpen()
                }}
              >
                {trainer.mode === 'loading' ? (
                  <Loader2 size={18} strokeWidth={2.5} aria-hidden className="animate-spin" />
                ) : (
                  <Dumbbell size={18} strokeWidth={2.5} aria-hidden />
                )}
              </IconButton>
              {/* What the button says about itself, always there for assistive technology. */}
              {trainer.note && (
                <span id={`${TRAINER_BUTTON_ID}-why`} className="sr-only">
                  {trainer.note}
                </span>
              )}
            </FanCard>
          )}
          {tutor?.kind === 'ready' && (
            <FanCard
              tour="tutor"
              description={es.hud.cards.tutor}
              descriptionId={`${TUTOR_BUTTON_ID}-what`}
            >
              <IconButton
                variant="surface"
                id={TUTOR_BUTTON_ID}
                aria-label={es.hud.tutor}
                aria-describedby={`${TUTOR_BUTTON_ID}-what`}
                title={es.hud.tutorHint}
                onClick={() => {
                  close()
                  tutor.onOpen()
                }}
              >
                <Bot size={18} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </FanCard>
          )}
          {tutor?.kind === 'not-enabled' && (
            <p
              role="note"
              className="border-soft rounded-lg bg-surface p-3 text-sm font-bold text-ink shadow-sm"
            >
              {es.hud.tutorNotEnabled}
            </p>
          )}
          {brujula && (
            <FanCard
              tour="brujula"
              description={es.hud.cards.brujula}
              descriptionId={`${BRUJULA_BUTTON_ID}-what`}
            >
              <IconButton
                variant="surface"
                id={BRUJULA_BUTTON_ID}
                aria-label={es.hud.brujula}
                aria-describedby={`${BRUJULA_BUTTON_ID}-what`}
                title={es.hud.brujula}
                onClick={() => {
                  close()
                  brujula.onOpen()
                }}
              >
                <Compass size={18} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </FanCard>
          )}
          {closing && (
            <FanCard description={es.hud.cards.closing} descriptionId="hud-closing-what">
              <IconButton
                variant="surface"
                id={CLOSING_BUTTON_ID}
                aria-label={es.hud.closing}
                aria-describedby="hud-closing-what"
                title={es.hud.closing}
                onClick={() => {
                  close()
                  closing.onOpen()
                }}
              >
                <Flag size={18} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </FanCard>
          )}
          {farewell && (
            <FanCard description={es.hud.cards.farewell} descriptionId="hud-farewell-what">
              <IconButton
                variant="surface"
                id={FAREWELL_BUTTON_ID}
                aria-label={es.hud.farewell}
                aria-describedby="hud-farewell-what"
                title={es.hud.farewell}
                onClick={() => {
                  close()
                  farewell.onOpen()
                }}
              >
                <Trophy size={18} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </FanCard>
          )}
          {suitcase && (
            <FanCard description={es.hud.cards.suitcase} descriptionId="hud-suitcase-what">
              <IconButton
                variant="surface"
                id={SUITCASE_BUTTON_ID}
                aria-label={es.hud.suitcase(suitcase.count, suitcase.total)}
                aria-describedby="hud-suitcase-what"
                title={es.hud.suitcase(suitcase.count, suitcase.total)}
                onClick={() => {
                  close()
                  suitcase.onOpen()
                }}
              >
                <Luggage size={18} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </FanCard>
          )}
          <FanCard tour="replay" description={es.tour.replayCard} descriptionId="hud-replay-what">
            <IconButton
              variant="surface"
              aria-label={es.tour.replayTitle}
              aria-describedby="hud-replay-what"
              title={es.tour.replayTitle}
              onClick={() => {
                close()
                requestTour()
              }}
            >
              <CircleHelp size={18} strokeWidth={2.5} aria-hidden />
            </IconButton>
          </FanCard>
          <FanCard tour="settings" description={es.hud.cards.settings}>
            <SettingsPopover
              onShowWelcome={
                onShowWelcome
                  ? () => {
                      close()
                      onShowWelcome()
                    }
                  : null
              }
            />
          </FanCard>
        </>
      )}
    </HudFan>
  )
}
