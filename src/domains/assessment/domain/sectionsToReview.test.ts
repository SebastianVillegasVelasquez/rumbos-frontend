import assert from 'node:assert/strict'
import { it } from 'node:test'
import { sectionsToReview } from './sectionsToReview.ts'

const section = (key: string, percent: string, weight: number) => ({
  key,
  percent,
  weight,
  points: '0.00',
  max: 10,
})

it('puts first the section with most points to win, not the lowest percent', () => {
  const sections = [
    section('listening', '66.67', 25),
    section('reading', '100.00', 25),
    section('writing', '50.00', 15),
  ]
  // Listening is missing 8.3 points of the total; Writing, 7.5.
  assert.deepEqual(sectionsToReview(sections, 1), ['listening'])
  assert.deepEqual(sectionsToReview(sections, 2), ['listening', 'writing'])
})

it('never names a full section', () => {
  assert.deepEqual(sectionsToReview([section('reading', '100.00', 25)], 2), [])
})

it('keeps the order of the exam on a tie', () => {
  const sections = [section('reading', '50.00', 25), section('listening', '50.00', 25)]
  assert.deepEqual(sectionsToReview(sections, 1), ['reading'])
})
