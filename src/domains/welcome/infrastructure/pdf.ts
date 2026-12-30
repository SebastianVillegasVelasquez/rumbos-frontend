import { getDocument, PDFWorker, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker'
import jbig2 from 'pdfjs-dist/wasm/jbig2.wasm?url'
import openjpeg from 'pdfjs-dist/wasm/openjpeg.wasm?url'
import qcms from 'pdfjs-dist/wasm/qcms_bg.wasm?url'

// pdf.js, for a document drawn by the app itself: Chrome does not start its own PDF viewer in a
// sandboxed frame, which is where Moodle puts the app. This file loads only with a document.

// The decoders of the less common image formats, under the names the build gives them.
const DECODERS: Record<string, string> = {
  'jbig2.wasm': jbig2,
  'openjpeg.wasm': openjpeg,
  'qcms_bg.wasm': qcms,
}

class Decoders {
  async fetch({ filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const url = DECODERS[filename]
    if (!url) throw new Error(`No ${filename}`)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${filename}: ${response.status}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

export interface OpenPdf {
  document: Promise<PDFDocumentProxy>
  close: () => void
}

// The bytes are copied: pdf.js takes what it is given for itself.
export const openPdf = (data: ArrayBuffer): OpenPdf => {
  const port = new PdfWorker()
  const worker = PDFWorker.create({ port })
  const task = getDocument({
    data: new Uint8Array(data.slice(0)),
    worker,
    BinaryDataFactory: Decoders,
    useWorkerFetch: false,
  })
  return {
    document: task.promise,
    close: () => {
      void task.destroy().finally(() => {
        worker.destroy()
        port.terminate()
      })
    },
  }
}
