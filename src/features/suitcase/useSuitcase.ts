import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../course-map/data/client.ts'
import { checked } from '../course-map/data/contract.ts'
import { parseSuitcase, SUITCASE_PATH } from './suitcase.ts'

export const SUITCASE_KEY = ['trainer', 'closing', 'suitcase'] as const

const NONE: ReadonlySet<string> = new Set()

const suitcaseApi = {
  list: async () =>
    checked(`GET ${SUITCASE_PATH}`, parseSuitcase)(await apiRequest<unknown>(SUITCASE_PATH)),
  keep: async (key: string) =>
    checked(
      `PUT ${SUITCASE_PATH}/{step_key}`,
      parseSuitcase
    )(await apiRequest<unknown>(`${SUITCASE_PATH}/${encodeURIComponent(key)}`, { method: 'PUT' })),
}

export interface SuitcaseView {
  // What the student kept: the backend's list plus what is still on its way there.
  keys: ReadonlySet<string>
  keep: (key: string) => void
}

// `persist` is a student's real visit. Otherwise (an editor's preview, the simulation) the bag
// lives in the component alone, as it always did, and nothing is written.
export const useSuitcase = (persist: boolean): SuitcaseView => {
  const queryClient = useQueryClient()
  const stored = useQuery({
    queryKey: SUITCASE_KEY,
    queryFn: suitcaseApi.list,
    enabled: persist,
    retry: 1,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
  // Kept here too, so a bag the server could not take still shows what the student put in.
  const [local, setLocal] = useState<ReadonlySet<string>>(NONE)
  const keep = useCallback(
    (key: string) => {
      setLocal((old) => new Set(old).add(key))
      if (!persist) return
      suitcaseApi
        .keep(key)
        .then((keys) => queryClient.setQueryData(SUITCASE_KEY, keys))
        .catch((error: unknown) => console.warn('[suitcase] could not keep', key, error))
    },
    [persist, queryClient]
  )
  const server = stored.data
  const keys = server && server.length > 0 ? new Set([...server, ...local]) : local
  return { keys, keep }
}

// What the map reads: only the backend's list, for a student who may come back to it.
export const useStoredSuitcase = (enabled: boolean): ReadonlySet<string> => {
  const stored = useQuery({
    queryKey: SUITCASE_KEY,
    queryFn: suitcaseApi.list,
    enabled,
    retry: 1,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
  return stored.data ? new Set(stored.data) : NONE
}
