import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  mayStartMusic,
  musicChoiceView,
  offersMusicChoice,
  previewSwitchStart,
} from './musicChoice.ts'

describe('welcome music choice', () => {
  it('words the state as text, both ways', () => {
    assert.equal(musicChoiceView({ on: true, track: null }).stateLabel, 'Activada')
    assert.equal(musicChoiceView({ on: false, track: null }).stateLabel, 'Desactivada')
  })

  it('with a track it names it; without one there is no title', () => {
    assert.equal(musicChoiceView({ on: true, track: { title: 'Brisa' } }).title, 'Brisa')
    assert.equal(musicChoiceView({ on: true, track: null }).title, null)
  })

  it('always says it can be changed later in the audio control', () => {
    assert.match(musicChoiceView({ on: false, track: null }).hint, /control de audio/)
  })

  it('is offered only with a track and only on the first step', () => {
    assert.equal(offersMusicChoice({ hasMusic: true, stepType: 'welcome' }), true)
    assert.equal(offersMusicChoice({ hasMusic: false, stepType: 'welcome' }), false)
    assert.equal(offersMusicChoice({ hasMusic: true, stepType: 'html' }), false)
  })

  it('the music does not start before the welcome has been reached', () => {
    const later = [{ type: 'html' }, { type: 'welcome' }, { type: 'quiz' }]
    assert.deepEqual(
      later.map((_, index) => mayStartMusic(later, index)),
      [false, true, true]
    )
    assert.equal(mayStartMusic([{ type: 'welcome' }, { type: 'html' }], 0), true)
    assert.equal(mayStartMusic([{ type: 'html' }], 0), true)
  })

  it('the preview switch starts like a student switch would, without the saved mute', () => {
    assert.equal(previewSwitchStart({ startAfterInteraction: true, dataSaver: false }), true)
    assert.equal(previewSwitchStart({ startAfterInteraction: false, dataSaver: false }), false)
    assert.equal(previewSwitchStart({ startAfterInteraction: true, dataSaver: true }), false)
  })
})
