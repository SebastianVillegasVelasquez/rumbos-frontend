import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { MapSettings } from '../../../shared/model/maps.ts'
import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import type { ClosingStatus } from '../../assessment/index.ts'
import { farewellLevel, farewellMood, farewellTexts, nextLevelOf } from './farewell.ts'

const settings = (extra: object) => ({ schemaVersion: 1, ...extra }) as unknown as MapSettings
const status = (final: string) => ({ outcome: { final: { status: final } } }) as ClosingStatus
const final = [{ type: 'assessment', purpose: 'final' }] as WelcomeStep[]

describe('the level a closing ends', () => {
  it('is the author’s, else the one the map trains or examines', () => {
    const trainer = { enabled: true, language: 'en', level: 'B1' }
    assert.equal(farewellLevel(settings({ trainer })), 'B1')
    assert.equal(farewellLevel(settings({ trainer, closing: { farewell: { level: 'A2' } } })), 'A2')
    const off = { ...trainer, enabled: false }
    assert.equal(farewellLevel(settings({ trainer: off, assessments: { enabled: true } })), 'B1')
  })

  it('is none for a course without levels', () => {
    assert.equal(farewellLevel(settings({})), null)
    const trainer = { enabled: false, language: 'en', level: 'A1' }
    assert.equal(farewellLevel(settings({ trainer, assessments: { enabled: false } })), null)
  })

  it('leads to the next one, and B2 to none', () => {
    assert.deepEqual((['A1', 'A2', 'B1', 'B2'] as const).map(nextLevelOf), ['A2', 'B1', 'B2', null])
  })
})

describe('what the farewell says', () => {
  it('congratulates a pass and encourages who can try again', () => {
    assert.equal(farewellMood(status('passed'), final), 'passed')
    assert.equal(farewellMood(status('not_required_passed_checkin'), final), 'passed')
    assert.equal(farewellMood(status('required'), final), 'retry')
    assert.equal(farewellMood(status('locked'), final), 'retry')
  })

  it('says nothing with the attempts spent or a result nobody knows', () => {
    assert.equal(farewellMood(status('exhausted'), final), null)
    assert.equal(farewellMood(null, final), null)
    assert.equal(farewellMood(null, []), 'passed')
  })

  it('uses the author’s words only for a pass, and the defaults for what is empty', () => {
    const own = settings({ closing: { farewell: { title: 'Adiós, {curso}', message: '  ' } } })
    const defaults = { title: 'T', message: 'M de {curso}' }
    assert.deepEqual(farewellTexts(own, 'passed', defaults, 'Inglés'), {
      title: 'Adiós, Inglés',
      message: 'M de Inglés',
    })
    assert.equal(farewellTexts(own, 'retry', defaults, 'Inglés').title, 'T')
  })
})
