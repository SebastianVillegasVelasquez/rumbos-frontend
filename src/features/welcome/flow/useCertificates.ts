import { useMemo } from 'react'
import type { Activity } from '../../../shared/model/moodle.ts'
import { useActivityList } from '../../embed/hostActivities.ts'
import { useHostState } from '../../embed/hostState.ts'
import { certificateCmidsOf } from '../../../domains/flow/index.ts'

const NONE: readonly Activity[] = []

// The course's certificate activities, from every place the app learns a module type: the
// host's course state (all a student gets), the editor's activity list, and the activities
// the caller already holds (the app outside Moodle).
export const useCertificateCmids = (
  activities: readonly Activity[] = NONE
): ReadonlySet<number> => {
  const hostState = useHostState()
  const list = useActivityList()
  return useMemo(
    () =>
      certificateCmidsOf([
        ...(hostState?.activities ?? []),
        ...(list.status === 'ready' ? list.items : []),
        ...activities.map(({ activityId, modname }) => ({ cmid: activityId, modname })),
      ]),
    [hostState, list, activities]
  )
}
