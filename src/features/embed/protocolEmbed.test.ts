import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  MAX_EMBED_BYTES,
  parseCapabilities,
  parseHostMessage,
  toWireMessage,
  type AppMessage,
} from './protocol.ts'

// Contract v5.15 (plugin docs/HOST-CONTRACT.md, "Embedded file of an activity"): the file of a
// resource handed over as bytes, so the closing sheet shows it without an overlay.

const host = (message: object) => parseHostMessage({ v: 1, ...message })
const embedded = (extra: object = {}) => ({
  type: 'rumbos:host-activity-embedded',
  cmid: 41,
  fileType: 'application/pdf',
  name: 'Cartilla.pdf',
  data: new ArrayBuffer(16),
  ...extra,
})

describe('capabilities.embed', () => {
  it('reads true only when exactly true, and defaults off', () => {
    assert.equal(parseCapabilities({ embed: true }).embed, true)
    for (const embed of ['yes', 1, null, undefined, {}])
      assert.equal(parseCapabilities({ embed }).embed, false)
    assert.equal(parseCapabilities(undefined).embed, false)
  })
})

describe('rumbos:host-activity-embedded', () => {
  it('carries the id, the type, the name and the bytes', () => {
    const data = new ArrayBuffer(16)
    assert.deepEqual(host(embedded({ data })), {
      type: 'rumbos:host-activity-embedded',
      v: 1,
      cmid: 41,
      fileType: 'application/pdf',
      name: 'Cartilla.pdf',
      data,
    })
  })

  it('takes every type on the list', () => {
    for (const fileType of [
      'application/pdf',
      'audio/mpeg',
      'audio/mp4',
      'audio/aac',
      'audio/ogg',
      'audio/wav',
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
    ])
      assert.equal(
        (host(embedded({ fileType })) as { fileType: string } | null)?.fileType,
        fileType
      )
  })

  it('drops whatever else the host adds, an address included', () => {
    const message = host(embedded({ url: 'https://lms.example.com/pluginfile.php/1/x.pdf' }))
    assert.ok(message)
    assert.equal('url' in message, false)
  })

  it('is ignored for a type off the list, however it looks', () => {
    for (const fileType of [
      'text/html',
      'image/svg+xml',
      'application/zip',
      '',
      null,
      7,
      undefined,
    ])
      assert.equal(host(embedded({ fileType })), null, String(fileType))
  })

  it('is ignored without a course module id', () => {
    for (const cmid of [0, -1, 1.5, '41', null, undefined])
      assert.equal(host(embedded({ cmid })), null, String(cmid))
  })

  it('is ignored when the bytes are not a buffer, are empty or are over the limit', () => {
    for (const data of [
      new Uint8Array(16),
      'JVBERi0=',
      null,
      undefined,
      [1, 2],
      new ArrayBuffer(0),
    ])
      assert.equal(host(embedded({ data })), null, String(data))
    assert.equal(host(embedded({ data: new ArrayBuffer(MAX_EMBED_BYTES + 1) })), null)
    assert.notEqual(host(embedded({ data: new ArrayBuffer(MAX_EMBED_BYTES) })), null)
  })

  it('is ignored when the name is not text', () => {
    for (const name of [null, 7, {}, undefined]) assert.equal(host(embedded({ name })), null)
  })
})

describe('rumbos:host-activity-embed-failed', () => {
  it('carries the five reasons', () => {
    for (const reason of ['not_found', 'forbidden', 'unsupported', 'too_large', 'unavailable'])
      assert.deepEqual(host({ type: 'rumbos:host-activity-embed-failed', cmid: 41, reason }), {
        type: 'rumbos:host-activity-embed-failed',
        v: 1,
        cmid: 41,
        reason,
      })
  })
  it('reads a reason it does not know as unavailable, which falls back to the overlay', () => {
    for (const reason of ['teapot', 7, null, undefined])
      assert.deepEqual(host({ type: 'rumbos:host-activity-embed-failed', cmid: 41, reason }), {
        type: 'rumbos:host-activity-embed-failed',
        v: 1,
        cmid: 41,
        reason: 'unavailable',
      })
  })
  it('is ignored without a course module id', () => {
    assert.equal(host({ type: 'rumbos:host-activity-embed-failed', cmid: 0, reason: 'x' }), null)
  })
})

describe('what the app sends for an embedded file', () => {
  for (const type of ['rumbos:activity-embed', 'rumbos:activity-embed-done'] as const) {
    it(`${type} carries the cmid and nothing else`, () => {
      const loose = { type, v: 1, cmid: 41, url: 'https://evil.example', name: 'x' }
      assert.deepEqual(toWireMessage(loose as unknown as AppMessage), { type, v: 1, cmid: 41 })
    })
    it(`${type} is not sent without a valid cmid`, () => {
      for (const cmid of [0, -1, 1.5, '41', NaN])
        assert.equal(toWireMessage({ type, v: 1, cmid } as unknown as AppMessage), null)
    })
  }
})
