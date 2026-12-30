import type { AssessmentItem, ItemResponse, SectionPayload, WrittenAnswersItem } from './types.ts'

// What an answer is, free of React: whether an item counts as answered, the word
// counter of a written task, the pairing of a matching task and the numbering the
// review screen uses. No keys and no correctness here: only completeness.

export type ItemStatus = 'empty' | 'partial' | 'done'

const text = (response: ItemResponse | undefined, key: string): string => {
  if (!response || !('values' in response)) return ''
  return response.values[key] ?? ''
}

// Words as a reader counts them: a run of non-space characters with at least one
// letter or digit. "don't" and "check-in" are one word; a lone dash is none.
export const countWords = (value: string): number =>
  value
    .trim()
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length

// What a written item asks for. The API sends an unset limit as null; an older one left it out.
export const writtenLimits = (
  item: Pick<WrittenAnswersItem, 'min_words' | 'max_words' | 'max_chars'>
): { words: { min: number; max: number } | null; maxChars: number | null } => ({
  words:
    item.min_words != null && item.max_words != null
      ? { min: item.min_words, max: item.max_words }
      : null,
  maxChars: item.max_chars ?? null,
})

const BLANK = /\{([A-Za-z0-9_]+)\}|_{6}/g

export interface TemplatePiece {
  kind: 'text' | 'blank'
  value: string
}

// The template as alternating pieces. The server writes a blank as `______` and reads its answer
// as b1, b2, … in order (blank_ids in the backend rubric); {id} names its own.
export const splitTemplate = (template: string): TemplatePiece[] => {
  const pieces: TemplatePiece[] = []
  let last = 0
  let unnamed = 0
  for (const match of template.matchAll(BLANK)) {
    if (match.index > last) pieces.push({ kind: 'text', value: template.slice(last, match.index) })
    pieces.push({ kind: 'blank', value: match[1] ?? `b${++unnamed}` })
    last = match.index + match[0].length
  }
  if (last < template.length) pieces.push({ kind: 'text', value: template.slice(last) })
  return pieces
}

// The words of the whole message: the template's own text plus what the student
// wrote in the blanks.
export const templateWordCount = (template: string, response: ItemResponse | undefined): number =>
  countWords(
    splitTemplate(template)
      .map((piece) => (piece.kind === 'text' ? piece.value : text(response, piece.value)))
      .join(' ')
  )

export type WordLimit = 'below' | 'within' | 'above'

export const wordLimit = (count: number, min: number, max: number): WordLimit =>
  count < min ? 'below' : count > max ? 'above' : 'within'

export const itemStatus = (
  item: AssessmentItem,
  response: ItemResponse | undefined
): ItemStatus => {
  switch (item.type) {
    case 'mcq':
    case 'listen_choose':
    case 'gap_choice':
      return response && 'option_id' in response && response.option_id ? 'done' : 'empty'
    case 'match_audio': {
      const pairs = response && 'pairs' in response ? response.pairs : []
      if (pairs.length === 0) return 'empty'
      return pairs.length >= item.clips.length ? 'done' : 'partial'
    }
    case 'form_fields': {
      const filled = item.fields.filter((f) => text(response, f.field_id).trim() !== '').length
      return filled === 0 ? 'empty' : filled === item.fields.length ? 'done' : 'partial'
    }
    case 'written_answers': {
      const filled = item.questions.filter((q) => text(response, q.q_id).trim() !== '').length
      return filled === 0 ? 'empty' : filled === item.questions.length ? 'done' : 'partial'
    }
    case 'template_text': {
      const blanks = splitTemplate(item.template).filter((p) => p.kind === 'blank')
      const filled = blanks.filter((p) => text(response, p.value).trim() !== '').length
      if (filled === 0) return 'empty'
      if (filled < blanks.length) return 'partial'
      return wordLimit(
        templateWordCount(item.template, response),
        item.min_words,
        item.max_words
      ) === 'within'
        ? 'done'
        : 'partial'
    }
  }
}

// ---- Matching: select one on each side, no drag and drop ---------------------------

export type Pair = [string, string]

// Pairs `clip` with `place`. A clip has one place and a place one clip: pairing
// over an existing link releases the other end.
export const pairUp = (pairs: readonly Pair[], clip: string, place: string): Pair[] => [
  ...pairs.filter(([c, p]) => c !== clip && p !== place),
  [clip, place],
]

export const unpair = (pairs: readonly Pair[], clip: string): Pair[] =>
  pairs.filter(([c]) => c !== clip)

export const placeOf = (pairs: readonly Pair[], clip: string): string | null =>
  pairs.find(([c]) => c === clip)?.[1] ?? null

export const clipAt = (pairs: readonly Pair[], place: string): string | null =>
  pairs.find(([, p]) => p === place)?.[0] ?? null

// ---- Numbering and the review list --------------------------------------------------

export interface NumberedItem {
  // The first number the item takes; a matching task takes one per audio.
  number: number
  last: number
  sectionKey: string
  sectionIndex: number
  item: AssessmentItem
}

// How many numbers an item takes on the paper: a matching task scores one point per
// pair, so it spans five numbers; every other item is one.
export const itemSpan = (item: AssessmentItem): number =>
  item.type === 'match_audio' ? Math.max(1, item.clips.length) : 1

// Items numbered across the sections, in the order shown. A section starts after the
// items the server says the earlier ones hold (`counts`), so numbers are right even
// while later sections have not loaded.
export const numberItems = (
  sections: readonly (SectionPayload | null)[],
  counts: readonly number[]
): NumberedItem[] => {
  const out: NumberedItem[] = []
  let base = 0
  sections.forEach((section, sectionIndex) => {
    if (section) {
      let next = base + 1
      for (const part of section.parts)
        for (const item of part.items) {
          const span = itemSpan(item)
          out.push({
            number: next,
            last: next + span - 1,
            sectionKey: section.key,
            sectionIndex,
            item,
          })
          next += span
        }
    }
    base += counts[sectionIndex] ?? 0
  })
  return out
}

export const unanswered = (
  numbered: readonly NumberedItem[],
  answers: Readonly<Record<string, ItemResponse>>
): NumberedItem[] => numbered.filter((n) => itemStatus(n.item, answers[n.item.item_id]) !== 'done')
