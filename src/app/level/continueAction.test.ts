import assert from 'node:assert/strict'
import { it } from 'node:test'
import { es } from '../../i18n/es.ts'
import { continueActionOf } from './continueAction.ts'

const calls: string[] = []
const target = {
  name: 'Lección 1',
  open: () => void calls.push('open'),
  show: () => void calls.push('show'),
}
const pending = { allComplete: false, openNextLevel: null, target, armed: false }

it('shows the next activity first and opens it on the second tap', () => {
  const first = continueActionOf(pending)
  const second = continueActionOf({ ...pending, armed: true })
  assert.ok(first.kind === 'continue' && second.kind === 'continue')
  assert.equal(first.label, es.hud.continue('Lección 1'))
  assert.equal(second.label, es.hud.open('Lección 1'))
  first.onClick()
  second.onClick()
  assert.deepEqual(calls, ['show', 'open'])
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
