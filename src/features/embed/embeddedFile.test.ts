import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checkEmbeddedFile, downloadName, kindOfType, type EmbeddedFile } from './embeddedFile.ts'
import { MAX_EMBED_BYTES, type EmbedFileType } from './protocol.ts'

// The app checks again what the host handed over, before it makes a blob address of it.

const bytes = (...values: number[]) => {
  const data = new Uint8Array(64)
  data.set(values)
  return data.buffer
}
const text = (value: string) => [...value].map((char) => char.charCodeAt(0))
const file = (type: EmbedFileType, data: ArrayBuffer, name = 'f'): EmbeddedFile => ({
  type,
  name,
  data,
})

const GOOD: [EmbedFileType, ArrayBuffer][] = [
  ['application/pdf', bytes(...text('%PDF-1.7'))],
  ['image/png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)],
  ['image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0)],
  ['image/gif', bytes(...text('GIF89a'))],
  ['image/webp', bytes(...text('RIFF'), 0, 0, 0, 0, ...text('WEBP'))],
  ['audio/wav', bytes(...text('RIFF'), 0, 0, 0, 0, ...text('WAVE'))],
  ['audio/ogg', bytes(...text('OggS'))],
  ['audio/mp4', bytes(0, 0, 0, 0x20, ...text('ftypM4A '))],
  ['audio/mpeg', bytes(...text('ID3'), 3)],
  ['audio/mpeg', bytes(0xff, 0xfb, 0x90)],
  ['audio/aac', bytes(0xff, 0xf1, 0x50)],
]

describe('a file whose first bytes are what its type says', () => {
  it('is accepted, and told apart as a document, audio or an image', () => {
    for (const [type, data] of GOOD)
      assert.equal(checkEmbeddedFile(file(type, data)), kindOfType(type), type)
    assert.equal(kindOfType('application/pdf'), 'pdf')
    assert.equal(kindOfType('audio/ogg'), 'audio')
    assert.equal(kindOfType('image/gif'), 'image')
  })

  it('takes a PDF with a few bytes before its header', () => {
    assert.equal(
      checkEmbeddedFile(file('application/pdf', bytes(0, 0, 0, ...text('%PDF-')))),
      'pdf'
    )
  })
})

describe('a file that is not what it says', () => {
  it('is refused: HTML or a script under a PDF or image type', () => {
    const html = bytes(...text('<html><script>alert(1)</script>'))
    for (const [type] of GOOD) assert.equal(checkEmbeddedFile(file(type, html)), null, type)
  })
  it('is refused when the type says another family', () => {
    assert.equal(checkEmbeddedFile(file('image/png', GOOD[0][1])), null)
    assert.equal(checkEmbeddedFile(file('application/pdf', GOOD[1][1])), null)
  })
  it('is refused when empty or over the limit', () => {
    assert.equal(checkEmbeddedFile(file('application/pdf', new ArrayBuffer(0))), null)
    const big = new ArrayBuffer(MAX_EMBED_BYTES + 1)
    new Uint8Array(big).set(text('%PDF-'))
    assert.equal(checkEmbeddedFile(file('application/pdf', big)), null)
  })
})

describe('the name a download gets', () => {
  const pdf = file('application/pdf', GOOD[0][1])
  it('keeps a plain name', () =>
    assert.equal(downloadName({ ...pdf, name: 'Cartilla.pdf' }, 't'), 'Cartilla.pdf'))
  it('drops a path, control characters and reserved characters', () => {
    assert.equal(downloadName({ ...pdf, name: '..\\..\\a/b:c*d\u0000.pdf' }, 't'), 'abcd.pdf')
  })
  it('falls back to the step title, and adds the extension of the type', () => {
    assert.equal(downloadName({ ...pdf, name: '' }, 'Micro currículo'), 'Micro currículo.pdf')
    assert.equal(downloadName({ ...pdf, name: 'Audiolibro' }, 't'), 'Audiolibro.pdf')
    assert.equal(downloadName({ ...pdf, name: '...' }, ''), 'archivo.pdf')
  })
})
