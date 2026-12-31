import assert from 'node:assert/strict'
import { it } from 'node:test'
import { courseLanguage } from './courseLanguage.ts'

it('takes the texts of the course as English', () => {
  for (const text of ['morning', 'NO SMOKING', 'Listen and choose the correct answer.', 'Gap (a):'])
    assert.equal(courseLanguage(text), 'en')
})

it('leaves the instructions in Spanish to the page', () => {
  for (const text of [
    'Escucha cada audio y elige la opción correcta.',
    'Empareja cada audio (1–5) con el lugar correcto: dock · restaurant',
  ])
    assert.equal(courseLanguage(text), undefined)
})

it('is not misled by a Spanish name', () => {
  assert.equal(courseLanguage('Of course. It is Calle del Faro.'), 'en')
  assert.equal(courseLanguage('There is a garden in San José.'), 'en')
})
