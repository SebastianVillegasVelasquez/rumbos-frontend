export { useBackendMoodleState } from './application/backendMoodleState.ts'
export {
  getBubbleLayout,
  pickSpot,
  publishBubbleLayout,
  useBubbleLayout,
} from './application/bubbleLayout.ts'
export { fetchDraftConsistently } from './application/draftCache.ts'
export {
  useDeleteBubble,
  useUpdateAppearance,
  useUpdateBubble,
  useUpdateView3d,
} from './application/draftMutations.ts'
export {
  type MoodleState,
  MoodleStateContext,
  type MoodleStateParams,
} from './application/moodleState.ts'
export {
  useCourseMap,
  useCourseMapsByCourse,
  useCreateBubble,
  usePendingActivityIds,
  usePublishedCourseMap,
  usePublishedMapsByCourse,
  useReorderBubbles,
  useSkins,
  useView3dScenes,
} from './application/queries.ts'
export { courseMapKeys } from './application/queryKeys.ts'
export { useCompletionNotices } from './application/useCompletionNotices.ts'
export { isWriteDiscarded } from './application/writeQueue.ts'
export { badgeNameOf, badgeOf, type StopBadge, stopOrders } from './domain/badge.ts'
export { withoutCodes } from './domain/activityCodes.ts'
export { canConfigureCompletion, completionNotices } from './domain/completionNotices.ts'
export { continueTarget } from './domain/continueTarget.ts'
export { courseTitleFrom } from './domain/courseTitle.ts'
export { type BubbleHeat, HEAT_STOPS } from './domain/heatScale.ts'
export { countsTowardProgress, progressCounts, type ProgressCounts } from './domain/progress.ts'
export {
  draftToRenderable,
  publishedToRenderable,
  type RenderableMap,
} from './domain/renderable.ts'
export { FALLBACK_SKIN } from './domain/resolveSkin.ts'
export { themePath, themeSkins } from './domain/themeSkins.ts'
export { DESCRIPTION3D_MAX_LENGTH, TITLE3D_MAX_LENGTH } from './domain/view3dLimits.ts'
export {
  deriveVisualState,
  type MapView,
  nextIncompleteSequence,
  type VisualState,
} from './domain/visualState.ts'
export {
  ACTIVITY_OPEN_MODE,
  createActivityOpener,
  isSafeActivityUrl,
} from './infrastructure/activityOpener.ts'
export { rememberCourseMap } from './infrastructure/recentMaps.ts'
