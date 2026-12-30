import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { subscribeHostOverlay, isHostOverlayOpen } from '../../../shared/hostOverlay.ts'
import { subscribeHostStateReceived } from '../../embed/index.ts'
import { createEligibilityChecks } from '../domain/eligibilityChecks.ts'
import { apiRequest } from '../../../shared/api/client.ts'
import { checked } from '../../../shared/api/contract.ts'
import { parseClosingStatus } from '../infrastructure/parseClosingStatus.ts'

// GET /trainer/closing: the backend's word on the closing flow and the student's journey. One
// query key, so the HUD, the cards and the screens read the same answer, and an exam that
// finishes only has to invalidate it.
export const CLOSING_STATUS_KEY = ['trainer', 'closing'] as const

export const closingApi = {
  // `fresh` makes the backend re-read Moodle completion instead of answering from its short
  // cache: only after an activity closed, when the answer is what the student is waiting for.
  status: async (fresh = false) =>
    checked(
      'GET /trainer/closing',
      parseClosingStatus
    )(await apiRequest<unknown>(fresh ? '/trainer/closing?fresh=1' : '/trainer/closing')),
}

export const useClosingStatus = (enabled: boolean) =>
  useQuery({
    queryKey: CLOSING_STATUS_KEY,
    queryFn: () => closingApi.status(),
    retry: 1,
    staleTime: 15_000,
    // The tab coming back is a trigger of its own (useClosingChecks), debounced and only after
    // a while away; focus events fire too often to read on each.
    refetchOnWindowFocus: false,
    enabled,
  })

// The moments after the first read at which the eligibility is read again (see
// eligibilityChecks.ts). The read on entry is the query itself.
export const useClosingChecks = (enabled: boolean) => {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!enabled) return
    const checks = createEligibilityChecks({
      fetchStatus: (fresh) => closingApi.status(fresh),
      apply: (status) => queryClient.setQueryData(CLOSING_STATUS_KEY, status),
      remaining: () =>
        queryClient.getQueryData<ReturnType<typeof parseClosingStatus>>(CLOSING_STATUS_KEY)
          ?.eligibility?.remainingCount ?? null,
      now: () => Date.now(),
      schedule: (run, delayMs) => {
        const id = window.setTimeout(run, delayMs)
        return () => window.clearTimeout(id)
      },
      // There is no client error channel for a feature read: a failure shows nothing to the
      // student and the next trigger asks again; the console keeps it for whoever looks.
      onError: (error) => console.warn('[closing] eligibility read failed', error),
    })
    // The host's overlay is the activity's popup: closing it is the app's "activity closed".
    let wasOpen = isHostOverlayOpen()
    const unsubscribeOverlay = subscribeHostOverlay(() => {
      const open = isHostOverlayOpen()
      if (wasOpen && !open) checks.activityClosed()
      wasOpen = open
    })
    // Finishing an activity changes the backend's answer and the host announces it with a state.
    const unsubscribeState = subscribeHostStateReceived(() => checks.hostStateReceived())
    const onVisibility = () => checks.visibilityChanged(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      unsubscribeOverlay()
      unsubscribeState()
      document.removeEventListener('visibilitychange', onVisibility)
      checks.dispose()
    }
  }, [enabled, queryClient])
}
