import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validated } from '../../../contracts/openapiExample.ts'
import { parseSuitcase } from './parseSuitcase.ts'

describe('the stored suitcase', () => {
  it('reads the backend body, checked against the contract', () => {
    const body = validated('GET', '/trainer/closing/suitcase', 200, {
      items: [{ step_key: 'a', kept_at: '2026-12-18T10:00:00Z' }],
    })
    assert.deepEqual(parseSuitcase(body), ['a'])
  })

  it('refuses a body that is not the contract', () => {
    assert.throws(() => parseSuitcase({ items: [{ kept_at: 'x' }] }))
    assert.throws(() => parseSuitcase(null))
    assert.throws(() => parseSuitcase({}))
  })
})
