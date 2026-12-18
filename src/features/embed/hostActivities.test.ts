import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import {
  clearHostActivities,
  getActivityList,
  getActivityView,
  markActivityEmbedding,
  markActivityListLoading,
  markActivityOpening,
  setHostActivities,
  setHostActivityClosed,
  setHostActivityEmbedded,
  setHostActivityEmbedFailed,
  setHostActivityOpenFailed,
  setHostActivityOpened,
} from './hostActivities.ts'

beforeEach(clearHostActivities)

describe('the conversation about one activity', () => {
  it('is seen only after it was asked for, shown and then closed', () => {
    assert.equal(getActivityView(41).status, 'idle')
    markActivityOpening(41)
    assert.equal(getActivityView(41).status, 'opening')
    setHostActivityOpened(41)
    assert.equal(getActivityView(41).status, 'open')
    setHostActivityClosed(41)
    assert.equal(getActivityView(41).status, 'seen')
  })
  it('a closed message out of the blue completes nothing', () => {
    setHostActivityClosed(41)
    assert.equal(getActivityView(41).status, 'idle')
    markActivityOpening(41)
    setHostActivityClosed(41)
    assert.equal(getActivityView(41).status, 'opening', 'closed before opened is not a view')
  })
  it('an answer about another activity changes nothing here', () => {
    markActivityOpening(41)
    setHostActivityOpened(42)
    setHostActivityOpenFailed(42, 'forbidden')
    assert.equal(getActivityView(41).status, 'opening')
    assert.equal(getActivityView(42).status, 'idle')
  })
  it('an unasked opened shows nothing', () => {
    setHostActivityOpened(41)
    assert.equal(getActivityView(41).status, 'idle')
  })
  it('a failure keeps its reason, and asking again starts over', () => {
    markActivityOpening(41)
    setHostActivityOpenFailed(41, 'forbidden')
    assert.deepEqual(getActivityView(41), { status: 'failed', reason: 'forbidden' })
    markActivityOpening(41)
    assert.equal(getActivityView(41).status, 'opening')
  })
  it('the end of the session forgets what was seen', () => {
    markActivityOpening(41)
    setHostActivityOpened(41)
    setHostActivityClosed(41)
    clearHostActivities()
    assert.equal(getActivityView(41).status, 'idle')
  })
})

describe('the list of activities', () => {
  it('goes from idle to loading to ready or error', () => {
    assert.equal(getActivityList().status, 'idle')
    markActivityListLoading()
    assert.equal(getActivityList().status, 'loading')
    setHostActivities({ type: 'rumbos:host-activities', v: 1, items: [] })
    assert.equal(getActivityList().status, 'ready')
    setHostActivities({ type: 'rumbos:host-activities', v: 1, error: 'capability' })
    assert.deepEqual(getActivityList(), { status: 'error', error: 'capability' })
  })
})

describe('the file of an activity shown inside the page (contract v5.15)', () => {
  const pdf = () => {
    const data = new Uint8Array(32)
    data.set([...'%PDF-1.7'].map((char) => char.charCodeAt(0)))
    return { type: 'application/pdf' as const, name: 'Cartilla.pdf', data: data.buffer }
  }

  it('is seen only after it was asked for, handed over and then closed', () => {
    markActivityEmbedding(41)
    assert.equal(getActivityView(41).status, 'embedding')
    setHostActivityEmbedded(41, pdf())
    assert.equal(getActivityView(41).status, 'embedded')
    setHostActivityClosed(41)
    assert.equal(getActivityView(41).status, 'seen')
  })
  it('a file nobody asked for shows nothing', () => {
    setHostActivityEmbedded(41, pdf())
    assert.equal(getActivityView(41).status, 'idle')
    markActivityOpening(41)
    setHostActivityEmbedded(41, pdf())
    assert.equal(getActivityView(41).status, 'opening')
  })
  it('a closed message while the file is only asked for completes nothing', () => {
    markActivityEmbedding(41)
    setHostActivityClosed(41)
    assert.equal(getActivityView(41).status, 'embedding')
  })
  it('a file that fails the second check is not shown: the step falls back', () => {
    markActivityEmbedding(41)
    setHostActivityEmbedded(41, { ...pdf(), data: new TextEncoder().encode('<html>').buffer })
    assert.deepEqual(getActivityView(41), { status: 'embed_failed', reason: 'unsupported' })
  })
  it('a refusal is remembered with its reason, only for a file that was asked for', () => {
    setHostActivityEmbedFailed(41, 'too_large')
    assert.equal(getActivityView(41).status, 'idle')
    markActivityEmbedding(41)
    setHostActivityEmbedFailed(41, 'too_large')
    assert.deepEqual(getActivityView(41), { status: 'embed_failed', reason: 'too_large' })
  })
  it('the session end drops the file', () => {
    markActivityEmbedding(41)
    setHostActivityEmbedded(41, pdf())
    clearHostActivities()
    assert.equal(getActivityView(41).status, 'idle')
  })
})
