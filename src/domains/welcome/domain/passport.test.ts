import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { completedAt, passportDate, passportMessage, ringText } from './passport.ts'

describe('passportDate', () => {
  it('writes the completion date in Spanish, without dots', () => {
    assert.equal(passportDate('2026-12-01T15:00:00Z'), '1 dic 2026')
  })

  it('is nothing while there is no date', () => {
    assert.equal(passportDate(null), null)
    assert.equal(passportDate('not a date'), null)
  })
})

describe('completedAt', () => {
  const sat = (passed: boolean): Parameters<typeof completedAt>[1] => ({
    final: {
      attempts: null,
      item: {
        purpose: 'final',
        title: 'Final',
        section_count: 5,
        item_count: 45,
        attempts: { used: 1, max: 3 },
        state: passed ? 'passed' : 'available',
        locked_reason: null,
        in_progress: null,
        best: { percent: '84.17', passed, finished_at: '2026-12-29T15:00:00Z' },
      },
    },
  })

  it('is the day of the course in Moodle, once there is one', () => {
    assert.equal(completedAt('2026-12-30T01:00:00Z', sat(true)), '2026-12-30T01:00:00Z')
  })

  it('is the day of the final until then, only if it was passed', () => {
    assert.equal(completedAt(null, sat(true)), '2026-12-29T15:00:00Z')
    assert.equal(completedAt(null, sat(false)), null)
    assert.equal(completedAt(null, null), null)
    assert.equal(completedAt(null, { final: null }), null)
  })
})

describe('passportMessage', () => {
  it('says a course was completed only for who passed', () => {
    assert.equal(
      passportMessage('passed', 'Inglés', 'A1'),
      '¡Sello obtenido! Completaste Inglés · A1.'
    )
    assert.equal(
      passportMessage('visited', 'Inglés', 'A1'),
      'Sello de visita. Recorriste Inglés · A1.'
    )
  })

  it('leaves the level out when the author wrote none', () => {
    assert.equal(passportMessage('passed', 'Inglés', null), '¡Sello obtenido! Completaste Inglés.')
  })
})

describe('ringText', () => {
  it('upper-cases and cuts what does not fit around the stamp', () => {
    assert.equal(ringText('Inglés para el Turismo'), 'INGLÉS PARA EL TURISMO')
    assert.equal(ringText('a'.repeat(40)), `${'A'.repeat(27)}…`)
  })
})
