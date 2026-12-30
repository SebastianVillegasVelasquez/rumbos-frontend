import type { SimState, JourneyScreen } from '../../domains/assessment/index.ts'
import { useState } from 'react'

// "Simular recorrido", with what the visit has open or dismissed on the way to the closing.
export const useSimulation = ({
  courseMapId,
  canSimulate,
}: {
  courseMapId: string | null
  canSimulate: boolean
}) => {
  // The closing flow, and what the visit has dismissed on the way to it. Declared here with
  // the simulation, which clears them.
  const [closingOpen, setClosingOpen] = useState(false)
  const [journeyDismissed, setJourneyDismissed] = useState<(JourneyScreen | 'route' | 'closing')[]>(
    []
  )
  // The student walked to the end of the closing: its last screen is due.
  const [farewellDue, setFarewellDue] = useState(false)
  const clearJourney = () => {
    setClosingOpen(false)
    setFarewellDue(false)
    setJourneyDismissed([])
  }
  // "Simular recorrido": in memory, for an editor looking at the student view of one level.
  // Leaving either ends it, with whatever it had open.
  const [simRun, setSimRun] = useState<{ level: string; state: SimState } | null>(null)
  if (simRun && (!canSimulate || simRun.level !== courseMapId)) {
    setSimRun(null)
    clearJourney()
  }
  const sim = canSimulate && simRun?.level === courseMapId ? simRun.state : null
  const simulating = sim !== null
  const updateSim = (change: (state: SimState) => SimState) =>
    setSimRun((current) => current && { ...current, state: change(current.state) })
  return {
    sim,
    simulating,
    simRun,
    setSimRun,
    updateSim,
    clearJourney,
    closingOpen,
    setClosingOpen,
    farewellDue,
    setFarewellDue,
    journeyDismissed,
    setJourneyDismissed,
  }
}

export type Simulation = ReturnType<typeof useSimulation>
