import { Issues, isRecord } from '../../../shared/api/contract.ts'
import type { SavedWord, Vocabulary } from '../domain/types.ts'

// The backend's saved words (GET /trainer/vocabulary/saved) to what the screens read:
// it answers a plain list keyed by entry_id, each word saying whether it is due.
export const readSavedWords = (value: unknown, endpoint: string): Vocabulary => {
  const issues = new Issues()
  issues.array('body', value, (path, item) => {
    if (!issues.record(path, item)) return
    issues.string(`${path}.entry_id`, item.entry_id)
    issues.string(`${path}.word`, item.word)
    issues.string(`${path}.translation`, item.translation)
    issues.number(`${path}.box`, item.box)
    issues.string(`${path}.due_at`, item.due_at)
    issues.boolean(`${path}.due`, item.due)
  })
  issues.settle(endpoint)
  const rows = (value as unknown[]).filter(isRecord)
  return {
    saved: rows.map((row): SavedWord => ({
      word_id: row.entry_id as string,
      word: row.word as string,
      translation: row.translation as string,
      box: row.box as number,
      due_at: row.due_at as string,
    })),
    due_count: rows.filter((row) => row.due === true).length,
  }
}
