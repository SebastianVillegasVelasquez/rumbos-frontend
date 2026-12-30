import { spreadPlacement } from '../../domains/editor-shell/index.ts'
import {
  useCreateBubble,
  usePendingActivityIds,
  useDeleteBubble,
  useUpdateBubble,
  isWriteDiscarded,
} from '../../domains/course-map/index.ts'
import { useChangeBackground } from '../../domains/course-map/ui/index.ts'
import { ApiError, isPreconditionRequired, isUnreachable } from '../../shared/api/client.ts'
import type { Activity } from '../../shared/model/moodle.ts'
import { useToast } from '../../components/ui/toastContext.ts'
import { es } from '../../i18n/es.ts'

// The editor's writes on the open level, and what to say when one fails.
export const useLevelEdits = (courseMapId: string | null, bubbleCount: number) => {
  const toast = useToast()
  const createBubble = useCreateBubble(courseMapId ?? '')
  const updateBubble = useUpdateBubble(courseMapId ?? '')
  const deleteBubble = useDeleteBubble(courseMapId ?? '')
  const pendingActivityIds = usePendingActivityIds(courseMapId ?? '')
  const changeBackground = useChangeBackground(courseMapId ?? '')
  const isSaving = updateBubble.isPending || createBubble.isPending || deleteBubble.isPending

  // A write the user was already told about (conflict dialog / toast) is not
  // an error to repeat in the banner.
  const realError = (error: unknown) => (isWriteDiscarded(error) ? null : error)
  const saveFailure = realError(updateBubble.error)
    ? { message: es.app.saveReverted, error: updateBubble.error }
    : createBubble.isError
      ? { message: es.app.placeActivityError, error: createBubble.error }
      : realError(deleteBubble.error)
        ? { message: es.app.deleteBubbleError, error: deleteBubble.error }
        : null
  const saveErrorMessage = saveFailure
    ? isPreconditionRequired(saveFailure.error)
      ? es.conflict.clientBug
      : isUnreachable(saveFailure.error)
        ? `${saveFailure.message} ${es.app.unreachableServer}`
        : saveFailure.message
    : null

  const dismissSaveError = () => {
    updateBubble.reset()
    createBubble.reset()
    deleteBubble.reset()
  }

  const placeActivity = (activityId: number, x: number, y: number) => {
    if (pendingActivityIds.includes(activityId)) return
    createBubble.mutate(
      { activityId, x, y },
      {
        onError: (error) => {
          if (error instanceof ApiError && error.status === 409) {
            const title = error.detail.courseMapTitle
            toast.show(
              typeof title === 'string'
                ? es.sidebar.placedInAnotherLevel(title)
                : es.sidebar.alreadyPlaced,
              'error'
            )
          }
        },
      }
    )
  }

  // The map is not on screen while the list is, so a row places itself: spread over the
  // level, so several placed in a row do not pile up on one spot.
  const placeFromList = (activity: Activity) => {
    const { x, y } = spreadPlacement(bubbleCount)
    placeActivity(activity.activityId, x, y)
    toast.show(es.shell.placed(activity.name), 'success')
  }

  return {
    createBubble,
    updateBubble,
    deleteBubble,
    pendingActivityIds,
    changeBackground,
    isSaving,
    saveErrorMessage,
    dismissSaveError,
    placeActivity,
    placeFromList,
  }
}

export type LevelEdits = ReturnType<typeof useLevelEdits>
