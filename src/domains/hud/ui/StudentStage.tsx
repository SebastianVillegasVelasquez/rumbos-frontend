import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import {
  subscribeHostBrujulaClosed,
  subscribeHostTutorClosed,
} from '../../../features/embed/hostCapabilities.ts'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Flag,
  Luggage,
  Box,
  CheckCircle2,
  CircleHelp,
  Compass,
  Dumbbell,
  Layers,
  ListChecks,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Menu,
  Minus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import { IconButton } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { ProgressCounts } from '../../../features/course-map/progress.ts'
import type { MapViewKind } from '../../view3d/index.ts'
import { GuidedTour } from '../../tour/ui/index.ts'
import { requestTour, useTourControl, type TourMemory } from '../../tour/index.ts'
import { PANEL_WIDTH, QUESTS_BUTTON_ID, QUEST_LOG_ID } from '../../quests/ui/index.ts'
import {
  GAP,
  GUTTER,
  TOUCH_TARGET,
  hudMetrics,
  type HudMetrics,
} from '../../../shared/hud/metrics.ts'
import { SettingsPopover } from './SettingsPopover.tsx'
import { FanCard, HudFan } from './HudFan.tsx'
import {
  HUD_MENU_BUTTON_ID,
  HUD_TOOLS_BUTTON_ID,
  focusHudControl,
} from '../../../shared/hud/ids.ts'
import { useIdleDim } from '../application/useIdleDim.ts'
import { useHudInsets } from '../application/useHudInsets.ts'
import { useStageSize } from '../application/useStageSize.ts'
import { isCoarsePointer } from '../infrastructure/pointer.ts'

export const TRAINER_BUTTON_ID = 'hud-trainer-button'
export const TUTOR_BUTTON_ID = 'hud-tutor-button'
export const BRUJULA_BUTTON_ID = 'hud-brujula-button'
export const CLOSING_BUTTON_ID = 'hud-closing-button'
export const SUITCASE_BUTTON_ID = 'hud-suitcase-button'

// "Cierre": the editor's way to look at the closing flow from the student view. A student never
// gets it: the journey brings them to the closing (assessment/closingResume.ts).
export interface ClosingEntry {
  onOpen: () => void
}

// "Mi maleta": the keepsakes a student put in the closing suitcase, kept on the server, so a
// student who comes back to the map can open it. Only offered once there is something in it.
export interface SuitcaseEntry {
  count: number
  onOpen: () => void
}

// "Tutor virtual": shown only when the host announced it can open the tutor (never a
// dead button). An editor previewing the student view on a host without it sees a
// quiet note instead.
export type TutorEntry = { kind: 'ready'; onOpen: () => void } | { kind: 'not-enabled' }

// "Brújula": the site's course assistant. Shown only when the host announced that it is on the
// page and can open its panel (contract v5.14); never a dead button.
export interface BrujulaEntry {
  onOpen: () => void
}

// "Entrenar": absent when the map has no trainer. Its state comes from the catalog
// (see trainer/availability.ts) and is never only implied: a button that cannot open
// says why in visible text (a UI convention, not a lock; editors are never blocked
// by the welcome flow).
export interface TrainerEntry {
  onOpen: () => void
  // `ready` and `error` open the stage (the error screen retries); the others cannot.
  mode: 'ready' | 'loading' | 'disabled' | 'error'
  // The words that go with the state; null when there is nothing to say.
  note: string | null
  // Editors keep the note on screen; students see it when they press the button.
  persistentNote: boolean
}

export type ContinueAction =
  | { kind: 'continue'; label: string; onClick: () => void }
  | { kind: 'next-level'; onClick: () => void }
  | { kind: 'done' }
  | { kind: 'none' }

interface StudentStageProps {
  levelTitle: string
  levelPosition: { index: number; count: number } | null
  progress: ProgressCounts
  // Absent when the course has a single level.
  onOpenLevels?: () => void
  onToggleQuests: () => void
  trainer?: TrainerEntry | null
  tutor?: TutorEntry | null
  brujula?: BrujulaEntry | null
  closing?: ClosingEntry | null
  suitcase?: SuitcaseEntry | null
  // The trainer's stage, while it is open: drawn over the map, the HUD behind it inert.
  overlay?: ReactNode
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
  // The 3D world is on screen: tell its page what the HUD covers.
  reportInsets?: boolean
  // The welcome curtain, while it is up. The map is not mounted behind it (its
  // intro plays when the curtain closes), the HUD is inert and the first-run
  // marks wait.
  curtain?: ReactNode
  // "Ver bienvenida" in Ajustes; absent when the map has no welcome to show.
  onShowWelcome?: (() => void) | null
  // The music control (lazy-loaded), when the map has music.
  audio: ReactNode | null
  // Absent while the host owns fullscreen (its exit control is in the corner).
  onEnterFullscreen: (() => void) | null
  continueAction: ContinueAction
  // An editor looking at the student view: the way back to editing.
  exitPreview: { label: string; onExit: () => void } | null
  // Misiones: the button toggles it, the panel itself is drawn by the caller
  // inside the stage (a side panel, or a bottom sheet when `compact`).
  // The guided tour: it starts by itself the first time for real students (never an editor's
  // preview), and again when asked for. `tourHidden`: something else has the screen.
  tourEligible: boolean
  tourHidden: boolean
  tourMemory: TourMemory
  reportTourDone: (version: number) => void
  questsOpen: boolean
  questsPanel: (layout: { compact: boolean; bottomOffset: string }) => ReactNode
  embedded: boolean
  children: (layout: Pick<HudMetrics, 'guardCompact'>) => ReactNode
}

// The student's stage: the map fills the screen and every control floats at an
// edge. The top-right corner stays empty on purpose; the host puts its exit
// control there in fullscreen. Placement rules live in metrics.ts, where a test
// checks them across screen sizes.
export const StudentStage = ({
  levelTitle,
  levelPosition,
  progress,
  onOpenLevels,
  onToggleQuests,
  trainer = null,
  tutor = null,
  brujula = null,
  closing = null,
  suitcase = null,
  overlay = null,
  view,
  zoom,
  audio,
  onEnterFullscreen,
  continueAction,
  exitPreview,
  tourEligible,
  tourHidden,
  tourMemory,
  reportTourDone,
  questsOpen,
  questsPanel,
  embedded,
  reportInsets = false,
  curtain = null,
  onShowWelcome = null,
  children,
}: StudentStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null)
  // Pressing the disabled button shows why, as text, for a few seconds.
  const [pressed, setPressed] = useState(false)
  useEffect(() => {
    if (!pressed) return
    const timer = window.setTimeout(() => setPressed(false), 4000)
    return () => window.clearTimeout(timer)
  }, [pressed])
  const cannotOpen = trainer?.mode === 'loading' || trainer?.mode === 'disabled'
  const reasonShown = Boolean(trainer?.note) && (trainer?.persistentNote || pressed)
  const { width, height } = useStageSize(stageRef)
  const dimmed = useIdleDim(questsOpen)
  const tourRunning = useTourControl().running
  useHudInsets(stageRef, reportInsets)

  // The host closed the tutor it opened: the button gets focus back.
  useEffect(() => subscribeHostTutorClosed(() => focusHudControl(TUTOR_BUTTON_ID)), [])
  // The same for Brújula's panel, which the host minimized.
  useEffect(
    () => subscribeHostBrujulaClosed(() => focusHudControl(BRUJULA_BUTTON_ID, HUD_MENU_BUTTON_ID)),
    []
  )

  // The toast stack would sit on top of "Continuar".
  useEffect(() => {
    document.documentElement.style.setProperty('--hud-toast-lift', '4rem')
    return () => {
      document.documentElement.style.removeProperty('--hud-toast-lift')
    }
  }, [])

  const metrics = hudMetrics({
    width,
    height,
    guardsTouch: embedded && isCoarsePointer(),
    hasPreviewPill: Boolean(exitPreview),
  })

  // An open bottom sheet owns the lower part of the screen: what it covers is
  // hidden and out of the tab order. An open side panel pushes the chip and the
  // preview pill to its right instead.
  const sheetOpen = questsOpen && metrics.compact
  const panelOffset = questsOpen && !metrics.compact ? PANEL_WIDTH + 2 * GUTTER : 0
  const coveredStyle = sheetOpen ? ({ visibility: 'hidden' } as const) : undefined

  const inset = (side: 'top' | 'right' | 'bottom' | 'left') =>
    `max(0.5rem, env(safe-area-inset-${side}, 0px))`

  // The title gives way (with an ellipsis) so the progress is never cut off.
  const chipProgress = progress.nothingTracked
    ? es.hud.chipNoTracking
    : progress.total > 0
      ? es.hud.chipProgress(progress.completed, progress.total)
      : null
  const chip = (
    <div
      className="hud-chip pointer-events-none absolute z-10 rounded-md px-3 py-1.5 text-white"
      data-hud-edge={metrics.chipOnTop ? 'top' : 'bottom'}
      inert={sheetOpen}
      style={{
        ...coveredStyle,
        background: 'var(--hud-scrim)',
        maxWidth: metrics.chipMaxWidth,
        ...(metrics.chipOnTop
          ? { top: inset('top'), left: '50%', transform: 'translateX(-50%)' }
          : {
              left: inset('left'),
              bottom: `calc(${inset('bottom')} + ${metrics.rects.guard ? '52px' : '0px'})`,
            }),
      }}
    >
      {levelPosition && (
        <span className="block text-xs font-semibold">
          {es.hud.levelPosition(levelPosition.index, levelPosition.count)}
        </span>
      )}
      <span className="flex gap-1 text-sm font-bold" title={levelTitle}>
        <span className="min-w-0 truncate">{levelTitle}</span>
        {chipProgress && <span className="shrink-0">{chipProgress}</span>}
      </span>
    </div>
  )

  return (
    <div ref={stageRef} className="relative h-full w-full" data-hud-dim={dimmed}>
      {curtain ? null : children({ guardCompact: metrics.guardCompact })}
      {curtain}

      <div className="contents" inert={curtain !== null || overlay !== null || tourRunning}>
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
              <FanCard
                tour="quests"
                description={es.hud.cards.quests}
                descriptionId="hud-quests-what"
              >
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
              {suitcase && (
                <FanCard description={es.hud.cards.suitcase} descriptionId="hud-suitcase-what">
                  <IconButton
                    variant="surface"
                    id={SUITCASE_BUTTON_ID}
                    aria-label={es.hud.suitcase(suitcase.count)}
                    aria-describedby="hud-suitcase-what"
                    title={es.hud.suitcase(suitcase.count)}
                    onClick={() => {
                      close()
                      suitcase.onOpen()
                    }}
                  >
                    <Luggage size={18} strokeWidth={2.5} aria-hidden />
                  </IconButton>
                </FanCard>
              )}
              <FanCard
                tour="replay"
                description={es.tour.replayCard}
                descriptionId="hud-replay-what"
              >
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

        {chip}

        {exitPreview && (
          <Button
            variant="secondary"
            size="sm"
            dense
            className="hud-dimmable pointer-events-auto absolute z-10"
            data-hud-edge="left"
            inert={sheetOpen}
            style={{
              ...coveredStyle,
              left: panelOffset || inset('left'),
              top: metrics.rects.pill?.y,
              maxWidth: metrics.pillMaxWidth,
            }}
            onClick={exitPreview.onExit}
          >
            <ArrowLeft size={16} strokeWidth={2.5} aria-hidden className="shrink-0" />
            <span className="min-w-0 truncate">{exitPreview.label}</span>
          </Button>
        )}

        <HudFan
          id={HUD_TOOLS_BUTTON_ID}
          label={es.hud.tools}
          icon={<SlidersHorizontal size={18} strokeWidth={3} aria-hidden />}
          corner="bottom-right"
          edge="right"
          tour="tools"
          panelWidth={metrics.fanWidth}
          panelMaxHeight={metrics.toolsMaxHeight}
          inert={sheetOpen}
          style={{ ...coveredStyle, right: inset('right'), bottom: inset('bottom') }}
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

        {continueAction.kind !== 'none' && (
          <div
            className="pointer-events-none absolute z-10 flex justify-center"
            data-hud-edge="bottom"
            inert={sheetOpen}
            style={{
              ...coveredStyle,
              left: '50%',
              transform: 'translateX(-50%)',
              bottom: inset('bottom'),
              width: metrics.continueMaxWidth,
            }}
          >
            {continueAction.kind === 'done' ? (
              <p
                className="hud-chip border-soft inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-md bg-leaf-tint px-4 text-sm font-bold text-leaf-dark"
                role="status"
              >
                <CheckCircle2 size={18} strokeWidth={2.5} aria-hidden className="shrink-0" />
                <span className="min-w-0 truncate">{es.hud.levelDone}</span>
              </p>
            ) : (
              <Button
                size="sm"
                data-tour="next"
                className="hud-dimmable pointer-events-auto max-w-full"
                onClick={continueAction.onClick}
                aria-label={
                  continueAction.kind === 'continue'
                    ? continueAction.label
                    : es.levels.goToNextLevel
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
        )}
        {questsPanel({
          compact: metrics.compact,
          // Clear of the bottom row (chip, Continuar, "Mover el mapa").
          bottomOffset: `calc(${inset('bottom')} + ${TOUCH_TARGET + 2 * GAP + (metrics.rects.guard ? TOUCH_TARGET + GAP : 0)}px)`,
        })}
      </div>
      {curtain === null && (
        <GuidedTour
          eligible={tourEligible}
          hidden={tourHidden || questsOpen}
          memory={tourMemory}
          reportDone={reportTourDone}
          stageRef={stageRef}
          controls={{
            levels: Boolean(onOpenLevels),
            trainer: trainer !== null,
            tutor: tutor?.kind === 'ready',
            brujula: brujula !== null,
            zoom: zoom !== null && zoom !== undefined,
            view: view !== null && view !== undefined,
            fullscreen: onEnterFullscreen !== null,
            music: audio !== null,
            continueButton: continueAction.kind === 'continue',
          }}
        />
      )}
      {overlay}
    </div>
  )
}
