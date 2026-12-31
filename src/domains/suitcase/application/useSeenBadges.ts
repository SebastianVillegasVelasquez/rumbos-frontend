import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { suitcaseApi } from '../infrastructure/suitcaseApi.ts'
import { SUITCASE_KEY } from './useSuitcase.ts'

const keyOf = (cmid: number) => `stop:${cmid}`

// Which badges were already celebrated. The backend keeps them beside the keepsakes; the badge
// itself is Moodle's completion and is not stored. `persist`: a student's real visit. `wanted`:
// there is something to compare, so the list is worth asking for.
export const useSeenBadges = (persist: boolean, wanted: boolean) => {
  const queryClient = useQueryClient()
  const stored = useQuery({
    queryKey: SUITCASE_KEY,
    queryFn: suitcaseApi.list,
    meta: { quiet: true },
    enabled: persist && wanted,
    retry: 1,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
  const [local, setLocal] = useState<ReadonlySet<number>>(new Set())
  const mark = useCallback(
    (cmid: number) => {
      setLocal((old) => new Set(old).add(cmid))
      if (!persist) return
      suitcaseApi
        .keep(keyOf(cmid))
        .then((keys) => queryClient.setQueryData(SUITCASE_KEY, keys))
        // An older backend, or no network: this browser remembers it on its own.
        .catch((error: unknown) => console.warn('[stops] could not keep', cmid, error))
    },
    [persist, queryClient]
  )
  return {
    has: (cmid: number) => local.has(cmid) || (stored.data?.includes(keyOf(cmid)) ?? false),
    // The answer came, or will not.
    settled: !persist || stored.isFetched,
    mark,
  }
}
