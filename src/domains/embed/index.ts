export { followHostDisplayPrefs } from './application/displayPrefs.ts'
export { EmbedContext, type EmbedContextValue, useEmbed } from './application/EmbedContext.ts'
export {
  type ActivityView,
  getActivityView,
  markActivityEmbedding,
  markActivityListLoading,
  markActivityOpening,
  useActivityList,
  useActivityView,
} from './application/hostActivities.ts'
export {
  getHostTour,
  subscribeHostBrujulaClosed,
  subscribeHostTutorClosed,
  useHostActivitiesListable,
  useHostActivityAvailable,
  useHostBrujulaAvailable,
  useHostEmbedAvailable,
  useHostNextLevelAvailable,
  useHostTutorAvailable,
} from './application/hostCapabilities.ts'
export { useHostCourseName, useHostHolder } from './application/hostCourse.ts'
export {
  getHostFlowProgress,
  getHostQuizReceivedCount,
  getHostQuizView,
  type HostFlowProgress,
  type HostQuizView,
  subscribeHostFlow,
} from './application/hostFlow.ts'
export { type HostNextLevel, useHostNextLevel } from './application/hostNextLevel.ts'
export {
  getHostFullscreen,
  RESERVED_CORNER_PX,
  useHostFullscreen,
} from './application/hostFullscreen.ts'
export {
  getHostState,
  getHostStateReceivedCount,
  subscribeHostStateReceived,
  useHostCompletionEnabled,
  useHostState,
  useHostSupportsActivitySettings,
} from './application/hostState.ts'
export {
  clearHostStats,
  markStatsRequested,
  markStatsSilent,
  useHostStats,
} from './application/hostStats.ts'
export { createEmbedSession, type EmbedPhase } from './application/session.ts'
export { useFullscreenEntry } from './application/useFullscreenEntry.ts'
export { useKeepStageThroughTab } from './application/useKeepStageThroughTab.ts'
export { useKeepStageThroughVideo } from './application/useKeepStageThroughVideo.ts'
export { checkEmbeddedFile, downloadName, type EmbeddedFile } from './domain/embeddedFile.ts'
export {
  applyHostStatus,
  indexCourseState,
  NOT_PLACED,
  type Placement,
  resolveHostBubbles,
  toActivity,
} from './domain/hostDerivation.ts'
export { preferredAspectRatio } from './domain/preferredSize.ts'
export type {
  CourseState,
  CourseStats,
  EmbedErrorCode,
  FlowMethod,
  FlowProgressItem,
  QuizResult,
} from './domain/protocol.ts'
export { createStateRequester } from './domain/stateRequester.ts'
export {
  createHostBridge,
  type HostBridge,
  isEmbeddedInHost,
  parseHostOrigin,
} from './infrastructure/hostBridge.ts'
export { createHostReports } from './infrastructure/hostReports.ts'
