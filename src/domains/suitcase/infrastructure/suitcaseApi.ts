import { apiRequest } from '../../../shared/api/client.ts'
import { checked } from '../../../shared/api/contract.ts'
import { parseSuitcase, SUITCASE_PATH } from './parseSuitcase.ts'

export const suitcaseApi = {
  list: async () =>
    checked(`GET ${SUITCASE_PATH}`, parseSuitcase)(await apiRequest<unknown>(SUITCASE_PATH)),
  keep: async (key: string) =>
    checked(
      `PUT ${SUITCASE_PATH}/{step_key}`,
      parseSuitcase
    )(await apiRequest<unknown>(`${SUITCASE_PATH}/${encodeURIComponent(key)}`, { method: 'PUT' })),
}
