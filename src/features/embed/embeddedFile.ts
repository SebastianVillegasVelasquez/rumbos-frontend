import { MAX_EMBED_BYTES, type EmbedFileType } from './protocol.ts'

// The file of a resource the host handed over as bytes (contract v5.15). The host already
// checked it; this checks again what the app is about to turn into a `blob:` address, because
// nothing that crosses the boundary is trusted: the declared type must be on the list, the size
// must fit and the first bytes must be what the type says. Dependency free, so every rule is a
// plain test.

export type EmbeddedKind = 'pdf' | 'audio' | 'image'

export interface EmbeddedFile {
  type: EmbedFileType
  // The file's own name: plain text, used for the download and never as HTML.
  name: string
  data: ArrayBuffer
}

export const kindOfType = (type: EmbedFileType): EmbeddedKind =>
  type === 'application/pdf' ? 'pdf' : type.startsWith('audio/') ? 'audio' : 'image'

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  signature.every((value, i) => bytes[offset + i] === value)

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0))

// What the first bytes say the file is, by family. A PDF may have a few bytes before its header
// (the format allows 1024); everything else starts at zero.
const sniff = (bytes: Uint8Array, type: EmbedFileType): boolean => {
  switch (type) {
    case 'application/pdf': {
      const head = ascii('%PDF-')
      for (let at = 0; at <= Math.min(1024, bytes.length - head.length); at++)
        if (startsWith(bytes, head, at)) return true
      return false
    }
    case 'image/png':
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case 'image/jpeg':
      return startsWith(bytes, [0xff, 0xd8, 0xff])
    case 'image/gif':
      return startsWith(bytes, ascii('GIF8'))
    case 'image/webp':
      return startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)
    case 'audio/wav':
      return startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WAVE'), 8)
    case 'audio/ogg':
      return startsWith(bytes, ascii('OggS'))
    case 'audio/mp4':
      return startsWith(bytes, ascii('ftyp'), 4)
    // An ID3 tag, or the 11 bits of frame sync an MP3 or ADTS stream starts with.
    case 'audio/mpeg':
    case 'audio/aac':
      return startsWith(bytes, ascii('ID3')) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  }
}

export const checkEmbeddedFile = (file: EmbeddedFile): EmbeddedKind | null => {
  const size = file.data.byteLength
  if (size === 0 || size > MAX_EMBED_BYTES) return null
  const head = new Uint8Array(file.data, 0, Math.min(size, 2048))
  return sniff(head, file.type) ? kindOfType(file.type) : null
}

// A name safe to hand to the browser as a download name: no path, no control characters, never
// empty. The extension of the type is added when the name has none.
const EXTENSION: Record<EmbedFileType, string> = {
  'application/pdf': 'pdf',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
}

export const downloadName = (file: EmbeddedFile, fallback: string): string => {
  // eslint-disable-next-line no-control-regex
  const clean = file.name.replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g, '').trim()
  const base =
    clean.replace(/^\.+/, '') || fallback.replace(/[\\/:*?"<>|]/g, '').trim() || 'archivo'
  return /\.[A-Za-z0-9]{1,5}$/.test(base) ? base : `${base}.${EXTENSION[file.type]}`
}
