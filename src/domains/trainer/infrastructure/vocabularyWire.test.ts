import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ContractError } from '../../../shared/api/contract.ts'
import { readSavedWords } from './vocabularyWire.ts'

const row = (entry_id: string, due: boolean) => ({
  entry_id,
  word: 'hello',
  translation: 'hola',
  lesson_id: 'l1',
  box: 2,
  due_at: '2026-01-01T00:00:00Z',
  due,
})

describe('readSavedWords', () => {
  it('keys each word by the entry id and counts the ones that are due', () => {
    const got = readSavedWords([row('v.1', true), row('v.2', false)], 'GET x')
    assert.deepEqual(got.saved[0], {
      word_id: 'v.1',
      word: 'hello',
      translation: 'hola',
      box: 2,
      due_at: '2026-01-01T00:00:00Z',
    })
    assert.equal(got.saved.length, 2)
    assert.equal(got.due_count, 1)
  })

  it('reads an empty list', () => {
    assert.deepEqual(readSavedWords([], 'GET x'), { saved: [], due_count: 0 })
  })

  it('refuses the old shape instead of showing an empty vocabulary', () => {
    assert.throws(() => readSavedWords({ saved: [], due_count: 0 }, 'GET x'), ContractError)
    assert.throws(() => readSavedWords([{ word_id: 'v.1' }], 'GET x'), ContractError)
  })
})
