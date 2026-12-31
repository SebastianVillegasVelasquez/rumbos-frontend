import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { test } from 'node:test'
import { DEFAULT_BACKGROUND_URL } from './defaultUrl.ts'

test('the default background keeps the URL that saved maps store', () => {
  assert.equal(DEFAULT_BACKGROUND_URL, '/assets/default-CneAbUdP.avif')
})

test('the default background is served from public/ and stays light', () => {
  const file = new URL(`../../../public${DEFAULT_BACKGROUND_URL}`, import.meta.url)
  assert.ok(statSync(file).size < 500_000)
})
