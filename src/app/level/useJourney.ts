import { CLOSING_BUTTON_ID } from '../../domains/hud/ui/index.ts'
import { bagSteps, doneKeys, isKeepsake, useStoredSuitcase } from '../../domains/suitcase/index.ts'
import { QUESTS_BUTTON_ID } from '../../domains/quests/ui/index.ts'
import { progressCounts } from '../../domains/course-map/index.ts'
import { useEmbed } from '../../domains/embed/index.ts'
import {
  closingStepsFor,
  finalPassed,
  closingFlowStateOf,
  closingPlaceOf,
  requiredContentDone,
  type ClosingFlowState,
  useClosingProgress,
  initialSim,
  simAttempt,
  simCheckin,
  simLastFailure,
  simRulesOf,
  simStatus,
  simWelcomeSteps,
  markScreenSeen,
  wasScreenSeen,
  type JourneyScreen,
  CLOSING_STATUS_KEY,
  useClosingChecks,
  useClosingStatus,
} from '../../domains/assessment/index.ts'
import {
  farewellLevel,
  farewellMood,
  useCertificateCmids,
  type FlowSimulation,
  useWelcome,
} from '../../domains/welcome/index.ts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { isContentBubble } from '../../shared/model/content.ts'
import { esCongratulations } from '../../i18n/congratulations.es.ts'
import { focusHudControl } from '../../shared/hud/ids.ts'
import { viewerStorage } from '../../shared/viewerStorage.ts'
import type { MapSettings } from '../../shared/model/maps.ts'
import type { WelcomeStep } from '../../shared/model/welcome.ts'
import type { ExitPreview } from '../shell/viewMode.ts'
import type { Level } from './useLevel.ts'
import type { Simulation } from './useSimulation.ts'

const NO_STEPS: WelcomeStep[] = []
// What the simulation's rules are read from while there is no map.
const NO_SETTINGS = { schemaVersion: 1 } as MapSettings

// The student's way to the closing: which screen or card comes next, the closing flow
// and the suitcase; or a simulation of all that.
export const useJourney = ({
  level: { renderable, activities, bubbles, moodle },
  simulation: {
    sim,
    simulating,
    setSimRun,
    updateSim,
    clearJourney,
    closingOpen,
    setClosingOpen,
    farewellDue,
    setFarewellDue,
    journeyDismissed,
    setJourneyDismissed,
  },
  courseMapId,
  canSimulate,
  embed,
  immersive,
  exitPreview,
  welcomeState,
  trainerOpen,
  progress,
}: {
  level: Level
  simulation: Simulation
  courseMapId: string | null
  canSimulate: boolean
  embed: ReturnType<typeof useEmbed>
  immersive: boolean
  exitPreview: ExitPreview
  welcomeState: ReturnType<typeof useWelcome>
  trainerOpen: boolean
  progress: ReturnType<typeof progressCounts>
}) => {
  const flowGate = welcomeState.flow
  // The closing flow. A student has no button into it: the journey brings them (see
  // closingResume.ts), worked out again on every load. It is never opened over the map for a
  // student who has not started it. Its steps come from the map.
  const closingSteps = renderable?.settings.closing?.enabled
    ? (renderable.settings.closing.steps ?? NO_STEPS)
    : NO_STEPS
  const certificates = useCertificateCmids(activities)
  // Students only: an editor's preview never asks, and the simulation has its own.
  const studentJourney =
    embed !== null && immersive && exitPreview === null && closingSteps.length > 0
  const realStatus = useClosingStatus(studentJourney).data ?? null
  useClosingChecks(studentJourney)
  const closingProgress = useClosingProgress({
    mapId: renderable?.id ?? null,
    steps: closingSteps,
    enabled: studentJourney,
    embed,
    certificates,
  })
  // The suitcase a returning student can open from the map: what they chose to keep (the
  // backend's list) and the keepsakes Moodle already has done.
  const storedBag = useStoredSuitcase(studentJourney)
  const [suitcaseOpen, setSuitcaseOpen] = useState(false)
  const simRules = simRulesOf(renderable?.settings ?? NO_SETTINGS)
  const simWelcome = simWelcomeSteps(
    renderable?.settings.welcome,
    esCongratulations.simulator.checkinTitle
  )
  const closingStatus = sim
    ? simStatus(sim, simRules, bubbles.filter((bubble) => !isContentBubble(bubble)).length)
    : realStatus
  // All this student can take home: a certificate still withheld counts too, so the total does
  // not grow on the way; a final they are exempt from does not.
  const keepsakes = closingStepsFor(closingSteps, closingStatus).filter(isKeepsake)
  const bag = bagSteps(
    keepsakes,
    storedBag,
    doneKeys(keepsakes, closingProgress.entries ?? []),
    finalPassed(closingStatus)
  )
  // What an exam step of a simulated flow reads and writes.
  const flowSimulation: FlowSimulation | null = sim
    ? {
        rules: simRules,
        checkin: sim.checkin,
        attempts: sim.attempts,
        onSimulate: (purpose, outcome) =>
          updateSim((state) =>
            purpose === 'check_in'
              ? simCheckin(state, outcome)
              : simAttempt(state, outcome, simRules)
          ),
      }
    : null
  // The entry is offered where there is a journey to play: a closing, or a welcome check-in.
  const simOffered =
    canSimulate && renderable !== null && (closingSteps.length > 0 || !simWelcome.addedCheckin)
  const startSimulation = () => {
    if (courseMapId === null) return
    // The preview's own welcome gives way to the simulated one.
    welcomeState.dismiss()
    clearJourney()
    setSimRun({ level: courseMapId, state: initialSim() })
  }
  // A new run: nothing open, no result and no attempt left from the one before.
  const resetSimulation = () => {
    clearJourney()
    updateSim((state) => initialSim(state.run + 1))
  }
  const exitSimulation = () => {
    clearJourney()
    setSimRun(null)
  }
  const queryClient = useQueryClient()
  // The certificate waits for a pass only for a student, or a simulation of one.
  const journeySteps = closingStepsFor(
    closingSteps,
    closingStatus,
    studentJourney || sim ? certificates : undefined
  )
  const certificateWithheld =
    journeySteps.length < closingStepsFor(closingSteps, closingStatus).length
  const welcomeBusy = sim
    ? sim.phase === 'welcome'
    : flowGate !== null && flowGate.state.status !== 'closed' && flowGate.state.status !== 'off'
  // The simulation keeps no progress: its closing counts as done once it was entered from the
  // congratulations, or once it was closed.
  const closingFlowState: ClosingFlowState = !simulating
    ? closingFlowStateOf(journeySteps, closingProgress.entries, certificates)
    : journeySteps.length === 0
      ? 'empty'
      : journeyDismissed.includes('congrats_checkin') || journeyDismissed.includes('closing')
        ? 'finished'
        : 'not_started'
  // Asked of the map's closing, not of what is left of it: a student with no step left still
  // gets the congratulations.
  const closingPlace =
    renderable && closingSteps.length > 0
      ? closingPlaceOf({
          status: closingStatus,
          flow: closingFlowState,
          seen: (screen) =>
            journeyDismissed.includes(screen) ||
            (!simulating && wasScreenSeen(viewerStorage(), renderable.id, screen)),
          dismissed: (screen) => journeyDismissed.includes(screen),
          contentDone: requiredContentDone(
            progress,
            !moodle.resolvedPending && !moodle.resolvedError
          ),
        })
      : null
  const journeyBlocked = welcomeBusy || trainerOpen
  // An open flow with no step left (the check-in just passed) has nothing to show.
  if (closingOpen && closingSteps.length > 0 && journeySteps.length === 0) setClosingOpen(false)
  const journeyScreen: JourneyScreen | null =
    closingPlace?.kind === 'screen' && !closingOpen && !journeyBlocked ? closingPlace.screen : null
  // The last screen of the closing, after everything else has been said. An editor looking at
  // the flow sees the one of a student who passed.
  const farewell =
    farewellDue && renderable && farewellLevel(renderable.settings) !== null
      ? exitPreview !== null && !simulating
        ? 'passed'
        : farewellMood(closingStatus, closingSteps)
      : null
  const farewellOpen =
    farewell !== null && journeyScreen === null && !closingOpen && !journeyBlocked
  const showClosingCard =
    closingPlace?.kind === 'card' && !closingOpen && !farewellOpen && !journeyBlocked
  const showRouteCard =
    closingPlace?.kind === 'route' &&
    !journeyDismissed.includes('route') &&
    !closingOpen &&
    !farewellOpen &&
    !journeyBlocked
  const simFailed = sim ? simLastFailure(sim, simRules) : null
  // The closing or a journey screen has the stage: what opens by itself on a level waits.
  const stageTaken = closingOpen || journeyScreen !== null || farewellOpen
  const finishJourneyScreen = () => {
    if (!journeyScreen || !renderable) return
    // The congratulations come once per browser; the "attempts spent" screen once per visit.
    if (!simulating && journeyScreen !== 'exhausted')
      markScreenSeen(viewerStorage(), renderable.id, journeyScreen)
    setJourneyDismissed((list) => [...list, journeyScreen])
    // The CTA of a passed check-in opens the closing flow, without the final exam.
    if (journeyScreen === 'congrats_checkin' && journeySteps.length > 0) setClosingOpen(true)
  }
  // The HUD's "Cierre" button is the editor's alone, to look at the flow from the student view.
  // Not while simulating: the journey is the way in then, as it is for a student.
  const editorSeesClosing =
    !simulating && exitPreview !== null && (embed === null || embed.role === 'editor')
  const closingWasOpen = useRef(false)
  useEffect(() => {
    if (closingOpen) {
      closingWasOpen.current = true
      return
    }
    if (!closingWasOpen.current) return
    closingWasOpen.current = false
    // A student has no closing button: the focus goes back to the HUD.
    focusHudControl(CLOSING_BUTTON_ID, QUESTS_BUTTON_ID)
  }, [closingOpen])
  const finishClosing = (done: Parameters<typeof closingProgress.finish>[0], arrived: boolean) => {
    setClosingOpen(false)
    setFarewellDue(arrived)
    if (simulating) setJourneyDismissed((list) => [...list, 'closing'])
    if (exitPreview === null) closingProgress.finish(done)
    void queryClient.invalidateQueries({ queryKey: CLOSING_STATUS_KEY })
  }
  const closeFarewell = () => {
    setFarewellDue(false)
    focusHudControl(CLOSING_BUTTON_ID, QUESTS_BUTTON_ID)
  }
  // The way back to that screen from the map, for a student who finished the closing and passed.
  const openFarewell =
    studentJourney &&
    renderable &&
    farewellLevel(renderable.settings) !== null &&
    closingFlowState === 'finished' &&
    farewellMood(closingStatus, closingSteps) === 'passed'
      ? () => setFarewellDue(true)
      : null
  const dismissRoute = () => setJourneyDismissed((list) => [...list, 'route'])

  return {
    closingSteps,
    certificates,
    studentJourney,
    closingProgress,
    keepsakes,
    bag,
    suitcaseOpen,
    setSuitcaseOpen,
    simRules,
    simWelcome,
    closingStatus,
    flowSimulation,
    simOffered,
    startSimulation,
    resetSimulation,
    exitSimulation,
    journeySteps,
    certificateWithheld,
    journeyBlocked,
    journeyScreen,
    showClosingCard,
    showRouteCard,
    simFailed,
    stageTaken,
    finishJourneyScreen,
    editorSeesClosing,
    finishClosing,
    farewell: farewellOpen ? farewell : null,
    closeFarewell,
    openFarewell,
    dismissRoute,
  }
}

export type Journey = ReturnType<typeof useJourney>
