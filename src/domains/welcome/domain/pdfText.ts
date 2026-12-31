// The words of a PDF page for a screen reader, with the headings and lists of the file when it
// says which they are. Plain shapes of what pdf.js gives, so nothing of it is needed here.

export interface PdfTextItem {
  // A piece of text, or the edge of a marked stretch of the page.
  str?: string
  hasEOL?: boolean
  type?: string
  id?: string
}

export interface PdfStructNode {
  role?: string
  children?: readonly PdfStructNode[]
  type?: string
  id?: string
  alt?: string
}

export interface PdfBlock {
  kind: 'heading' | 'item' | 'text'
  // Of a heading: 1 to 6.
  level?: number
  text: string
}

// The language the file says it is in, when it is one a browser understands.
export const pdfLanguage = (info: unknown): string | undefined => {
  const said = (info as { Language?: unknown } | null)?.Language
  return typeof said === 'string' && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(said) ? said : undefined
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()

const kindOf = (role: string): Omit<PdfBlock, 'text'> | null => {
  const heading = /^H([1-6])?$/.exec(role)
  if (heading) return { kind: 'heading', level: Number(heading[1] ?? 1) }
  if (role === 'LI') return { kind: 'item' }
  // A table is read row by row.
  if (['P', 'TR', 'Caption', 'Figure', 'Formula', 'BlockQuote', 'Note'].includes(role))
    return { kind: 'text' }
  return null
}

// pdf.js gives the spaces between words as text of their own, and says where a line ends.
const wordsOf = (item: PdfTextItem) => (item.str ?? '') + (item.hasEOL ? ' ' : '')

export const pdfBlocks = (
  items: readonly PdfTextItem[],
  tree: PdfStructNode | null
): PdfBlock[] => {
  const all = tidy(items.map(wordsOf).join(''))
  const plain: PdfBlock[] = all ? [{ kind: 'text', text: all }] : []
  if (!tree) return plain

  // The words of each marked stretch, by its id.
  const marked = new Map<string, string>()
  const open: (string | undefined)[] = []
  for (const item of items) {
    if (item.type?.startsWith('beginMarkedContent')) open.push(item.id)
    else if (item.type === 'endMarkedContent') open.pop()
    else {
      const id = open.findLast((one) => one !== undefined)
      if (id !== undefined) marked.set(id, (marked.get(id) ?? '') + wordsOf(item))
    }
  }

  const said = (node: PdfStructNode): string =>
    node.type === 'content'
      ? (marked.get(node.id ?? '') ?? '')
      : node.alt
        ? node.alt
        : (node.children ?? []).map(said).join(' ')
  const blocks: PdfBlock[] = []
  const add = (kind: Omit<PdfBlock, 'text'>, text: string) => {
    if (tidy(text)) blocks.push({ ...kind, text: tidy(text) })
  }
  const walk = (node: PdfStructNode) => {
    if (node.type === 'content') return add({ kind: 'text' }, said(node))
    const kind = kindOf(node.role ?? '')
    if (kind) add(kind, said(node))
    else if (node.alt) add({ kind: 'text' }, node.alt)
    else node.children?.forEach(walk)
  }
  walk(tree)

  // A file that marks only some of its words must not lose the rest.
  const letters = (text: string) => text.replace(/\s/g, '').length
  const kept = blocks.reduce((sum, block) => sum + letters(block.text), 0)
  return kept >= letters(all) * 0.95 ? blocks : plain
}
