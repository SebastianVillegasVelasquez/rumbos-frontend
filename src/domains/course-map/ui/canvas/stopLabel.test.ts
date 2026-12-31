import assert from 'node:assert/strict'
import { it } from 'node:test'
import { stopLabel } from './stopLabel.ts'

const stop = {
  order: 3,
  name: 'Taller 1',
  state: 'available',
  isNext: false,
  informational: false,
  reason: null,
} as const

it('says the number, the name and the state of a stop', () => {
  assert.equal(stopLabel(stop), 'Parada 3: Taller 1. Disponible')
  assert.equal(stopLabel({ ...stop, state: 'complete' }), 'Parada 3: Taller 1. Completada')
  assert.equal(stopLabel({ ...stop, isNext: true }), 'Parada 3: Taller 1. Es lo que sigue')
})

it('says why a stop is closed', () => {
  assert.equal(
    stopLabel({ ...stop, state: 'locked', reason: 'Disponible desde el lunes' }),
    'Parada 3: Taller 1. Bloqueada. Disponible desde el lunes'
  )
})

it('never tells the name of an activity that is still hidden', () => {
  const said = stopLabel({ ...stop, name: 'Examen sorpresa', state: 'teaser' })
  assert.equal(said, 'Parada 3: Próximamente. Aparecerá más adelante')
})

it('says that a content bubble is information', () => {
  assert.equal(
    stopLabel({ ...stop, order: undefined, name: 'Bienvenida', informational: true }),
    'Información: Bienvenida'
  )
})
