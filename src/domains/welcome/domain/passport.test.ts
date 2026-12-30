import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { passportDate, passportMessage, ringText } from './passport.ts'

describe('passportDate', () => {
  it('writes the completion date in Spanish, without dots', () => {
    assert.equal(passportDate('2026-12-01T15:00:00Z'), '1 dic 2026')
  })

  it('shows a dash while there is no date', () => {
    assert.equal(passportDate(null), '—')
    assert.equal(passportDate('not a date'), '—')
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
