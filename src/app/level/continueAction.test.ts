import assert from 'node:assert/strict'
import { it } from 'node:test'
import { es } from '../../i18n/es.ts'
import { continueActionOf } from './continueAction.ts'

const calls: string[] = []
const target = {
  name: 'Lección 1',
  open: () => void calls.push('open'),
}
const pending = { allComplete: false, openNextLevel: null, target }

it('takes the student to the next activity', () => {
  const action = continueActionOf(pending)
  assert.ok(action.kind === 'continue')
  assert.equal(action.label, es.hud.continue('Lección 1'))
  action.onClick()
  assert.deepEqual(calls, ['open'])
})

it('offers the next level once everything is complete, or says it is done', () => {
  const openNextLevel = () => {}
  assert.deepEqual(continueActionOf({ ...pending, allComplete: true, openNextLevel }), {
    kind: 'next-level',
    onClick: openNextLevel,
  })
  assert.deepEqual(continueActionOf({ ...pending, allComplete: true }), {
    kind: 'done',
    onClick: null,
  })
})

it('opens the end of the level again from "Nivel completado"', () => {
  const openFarewell = () => {}
  assert.deepEqual(continueActionOf({ ...pending, allComplete: true, openFarewell }), {
    kind: 'done',
    onClick: openFarewell,
  })
})

it('offers nothing without a next activity', () => {
  assert.deepEqual(continueActionOf({ ...pending, target: null }), { kind: 'none' })
})
