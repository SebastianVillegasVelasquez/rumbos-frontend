import assert from 'node:assert/strict'
import { it } from 'node:test'
import { es } from '../../../../i18n/es.ts'
import { esJourney } from '../../../../i18n/closingJourney.es.ts'
import type { WelcomeStep } from '../../../../shared/model/welcome.ts'
import { createFlowState, toStepInfo } from '../../../flow/index.ts'
import { nextLabelOf } from './nextLabel.ts'

const steps = [
  { key: 'hello', type: 'welcome', title: 'Hola', mandatory: false, revision: 1 },
  { key: 'read', type: 'html', title: 'Leer', mandatory: false, revision: 1 },
] as unknown as WelcomeStep[]
const infos = steps.map((step) => toStepInfo(step, new Set()))
const label = (index: number, more: object = {}, flowKey: 'welcome' | 'closing' = 'welcome') =>
  nextLabelOf({
    step: { ...steps[index], ...more } as WelcomeStep,
    state: { ...createFlowState(infos, [], 'normal', false, false), index },
    flowKey,
    simulation: null,
    journeyTexts: null,
  })

it('starts each flow in its own words, or in the author’s', () => {
  assert.equal(label(0), es.welcome.start)
  assert.equal(label(0, {}, 'closing'), esJourney.collect)
  assert.equal(label(0, { buttonLabel: ' Vamos ' }), 'Vamos')
})

it('says "finish" on the last step', () => {
  assert.equal(label(1), es.flow.finish)
})
