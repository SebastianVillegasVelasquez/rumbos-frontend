import { apiRequest } from '../../../shared/api/client.ts'
import { checked } from '../../../shared/api/contract.ts'
import { refuseLeak } from './leakGuard.ts'
import { FORMS_ENDPOINT, parseForms } from './parseForms.ts'
import { type AssessmentForm } from '../domain/forms.ts'
import { parseAssessmentList } from './listContract.ts'
import type {
  AssessmentList,
  AssessmentPurpose,
  AssessmentResult,
  AttemptStart,
  ItemResponse,
  SaveAck,
  SectionPayload,
} from '../domain/types.ts'

// The assessment endpoints of contract v2. Every answer passes the leak guard:
// a response that carries a key or a correctness field is refused whole, so it
// is never stored in state, a cache or the DOM.
const BASE = '/trainer'

const get = async <T>(path: string): Promise<T> => refuseLeak(await apiRequest<T>(`${BASE}${path}`))

export const assessmentApi = {
  list: async (): Promise<AssessmentList> =>
    checked('GET /trainer/assessments', parseAssessmentList)(await get<unknown>('/assessments')),

  // Editors only: the exam forms a map can be set up with.
  forms: async (): Promise<AssessmentForm[]> =>
    checked(FORMS_ENDPOINT, parseForms)(await apiRequest<unknown>(`${BASE}/assessments/forms`)),

  // 201 on a new attempt, 200 when one is resumed: the caller needs no difference.
  start: async (purpose: AssessmentPurpose) =>
    refuseLeak(
      await apiRequest<AttemptStart>(`${BASE}/assessments/${purpose}/attempts`, { method: 'POST' })
    ),

  section: (attemptId: string, key: string) =>
    get<SectionPayload>(`/attempts/${attemptId}/sections/${key}`),

  save: async (attemptId: string, answers: { item_id: string; response: ItemResponse }[]) =>
    refuseLeak(
      await apiRequest<SaveAck>(`${BASE}/attempts/${attemptId}/answers`, {
        method: 'PUT',
        body: { answers },
      })
    ),

  submit: async (attemptId: string) =>
    refuseLeak(
      await apiRequest<AssessmentResult>(`${BASE}/attempts/${attemptId}/submit`, { method: 'POST' })
    ),

  result: (attemptId: string) => get<AssessmentResult>(`/attempts/${attemptId}/result`),
}

export type ReportReason = 'wrong_answer' | 'unclear' | 'audio' | 'offensive' | 'other'
// The backend stores one text of up to 500 characters: the reason, then the note.
const REPORT_TEXT_MAX = 500
export const REPORT_NOTE_MAX = 440

export const reportText = (reason: string, note: string): string => {
  const more = note.trim()
  return (more === '' ? reason : `${reason}: ${more}`).slice(0, REPORT_TEXT_MAX)
}

// "Reportar un error" on a practice step. An exam has no activity to report against.
export const sendReport = (report: {
  activity_id: string
  step_id: string | null
  text: string
}): Promise<void> => apiRequest<void>(`${BASE}/reports`, { method: 'POST', body: report })
