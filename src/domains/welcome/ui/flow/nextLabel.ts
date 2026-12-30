import { esJourney } from '../../../../i18n/closingJourney.es.ts'
import { simLastFailure, failureText, type JourneySettings } from '../../../assessment/index.ts'
import { es } from '../../../../i18n/es.ts'
import type { FlowKey, WelcomeStep } from '../../../../shared/model/welcome.ts'
import type { FlowSimulation } from '../../domain/flowSimulation.ts'
import type { FlowState } from '../../../flow/index.ts'

const text = es.flow

// What "Continuar" says on this step.
export const nextLabelOf = ({
  step,
  state,
  flowKey,
  simulation,
  journeyTexts,
}: {
  step: WelcomeStep
  state: FlowState
  flowKey: FlowKey
  simulation: FlowSimulation | null
  journeyTexts: JourneySettings | null
}): string => {
  if (step.type === 'welcome' && step.buttonLabel?.trim()) return step.buttonLabel.trim()
  if (step.type === 'welcome' && state.index === 0)
    return flowKey === 'closing' ? esJourney.collect : es.welcome.start
  // A simulated failed final is on screen: its button may carry the author's own words.
  if (simulation && step.type === 'assessment' && step.purpose === 'final') {
    const attempt =
      state.assessment[step.key] === 'done' ? simLastFailure(simulation, simulation.rules) : null
    const own =
      attempt === null
        ? ''
        : failureText(journeyTexts, {
            attempt,
            max: simulation.rules.finalMaxAttempts,
            threshold: simulation.rules.policy.pass_percent,
          }).ctaLabel
    if (own) return own
  }
  return state.index === state.steps.length - 1 ? text.finish : text.next
}
