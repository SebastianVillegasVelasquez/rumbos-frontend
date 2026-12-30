import { es } from '../../../i18n/es.ts'
import { gateOf, type FlowState } from '../../../domains/flow/index.ts'

const text = es.flow

// What "Continuar" waits for, as visible text.
export const waitingText = (state: FlowState, certificate = false): string | null => {
  const gate = gateOf(state)
  // A step that can be left (done, optional or in review) explains nothing.
  if (gate.canContinue) return null
  switch (gate.waitingFor) {
    case 'route':
      return es.flow.route.waiting
    case 'time':
      return text.waiting.time(gate.secondsLeft)
    case 'ack':
      return text.waiting.ack
    case 'time-and-ack':
      return text.waiting.timeAndAck(gate.secondsLeft)
    case 'quiz':
      return text.waiting.quiz
    case 'assessment':
      return text.waiting.assessment
    case 'activity':
      return certificate ? text.waiting.certificate : text.waiting.activity
    case 'module':
      return text.waiting.module
    default:
      return null
  }
}
