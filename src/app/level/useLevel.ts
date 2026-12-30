import {
  useActiveTheme,
  useBrandName,
  useThemeSlot,
  deriveTheme,
} from '../../domains/theme/index.ts'
import {
  themeSkins,
  rememberCourseMap,
  useCourseMap,
  useCourseMapsByCourse,
  usePublishedCourseMap,
  usePublishedMapsByCourse,
  useSkins,
  draftToRenderable,
  publishedToRenderable,
  useBackendMoodleState,
  MoodleStateContext,
  withoutCodes,
} from '../../domains/course-map/index.ts'
import { useEmbed } from '../../domains/embed/index.ts'
import { use, useEffect, useMemo } from 'react'
import { isContentBubble } from '../../shared/model/content.ts'
import { ApiError } from '../../shared/api/client.ts'
import type { RenderableBubble } from '../../shared/model/bubbles.ts'
import type { ResolvedBubble } from '../../shared/model/moodle.ts'
import { es } from '../../i18n/es.ts'

// A stable empty list, so a map that is still loading does not look new on
// every render.
export const NO_BUBBLES: RenderableBubble[] = []

// The open level: its map (draft or published), what Moodle says of it, and its
// neighbours in the course.
export const useLevel = ({
  courseMapId,
  showPublished,
  isEditor,
  hostStudentMode,
  embed,
  simCompleted,
}: {
  courseMapId: string | null
  showPublished: boolean
  isEditor: boolean
  hostStudentMode: boolean
  embed: ReturnType<typeof useEmbed>
  // "Simular todas las actividades completadas" draws them so, over the map and in memory.
  simCompleted: boolean
}) => {
  // The Moodle data source: the backend here, the embed host under /embed.
  const useMoodleState = use(MoodleStateContext) ?? useBackendMoodleState
  // Draft and published data use separate queries; only the one for the
  // current view mode is enabled.
  const draftId = showPublished ? null : courseMapId
  const publishedId = showPublished ? courseMapId : null

  const draftQuery = useCourseMap(draftId)
  const publishedQuery = usePublishedCourseMap(publishedId)
  const mapQuery = showPublished ? publishedQuery : draftQuery
  // Embedded students may only read published data, whose skins are frozen
  // into the snapshot.
  const skinsQuery = useSkins(!hostStudentMode)

  // The one shape the canvas, HUD and skin resolution consume, whichever
  // side it came from.
  const storedRenderable = useMemo(() => {
    if (showPublished)
      return publishedQuery.data ? publishedToRenderable(publishedQuery.data) : null
    return draftQuery.data ? draftToRenderable(draftQuery.data, skinsQuery.data?.items ?? []) : null
  }, [showPublished, publishedQuery.data, draftQuery.data, skinsQuery.data])
  const moodleCourseId = storedRenderable?.moodleCourseId ?? null

  const source = useMoodleState({
    draftId,
    publishedId,
    showPublished,
    isEditor,
    moodleCourseId,
    bubbles: storedRenderable?.bubbles ?? NO_BUBBLES,
  })
  const { activities: sourceActivities, resolved: sourceResolved } = source
  // Students, and the editor's preview, read the names without the course team's codes.
  const names = useMemo(() => {
    const own = { activities: sourceActivities, resolved: sourceResolved }
    return isEditor ? own : withoutCodes(own)
  }, [isEditor, sourceActivities, sourceResolved])
  const moodle = { ...source, ...names }
  // The map with each bubble's status as the Moodle source reports it.
  const renderable = useMemo(
    () => (storedRenderable ? { ...storedRenderable, bubbles: moodle.bubbles } : null),
    [storedRenderable, moodle.bubbles]
  )

  // Siblings of the currently-open level, for the breadcrumb and prev/next
  // navigation - only meaningful once we know which course this map
  // belongs to, so it's fetched off the map query, not the route.
  const draftSiblingsQuery = useCourseMapsByCourse(showPublished ? null : moodleCourseId)
  const publishedSiblingsQuery = usePublishedMapsByCourse(showPublished ? moodleCourseId : null)
  const siblingsData = showPublished ? publishedSiblingsQuery.data : draftSiblingsQuery.data
  const siblingLevels = useMemo(() => siblingsData ?? [], [siblingsData])
  const currentLevelIndex = siblingLevels.findIndex((level) => level.id === courseMapId)
  const prevLevel = currentLevelIndex > 0 ? siblingLevels[currentLevelIndex - 1] : null
  const nextLevel =
    currentLevelIndex !== -1 && currentLevelIndex < siblingLevels.length - 1
      ? siblingLevels[currentLevelIndex + 1]
      : null

  // The open level's look; without one the level list (if any) decides.
  useThemeSlot('level', renderable ? (renderable.settings.theme ?? null) : undefined)
  const brand = useBrandName()
  const theme = useActiveTheme()
  const themedSkins = useMemo(
    () => themeSkins(renderable?.skins ?? [], deriveTheme(theme).vars),
    [renderable?.skins, theme]
  )

  useEffect(() => {
    if (draftQuery.data && !embed) rememberCourseMap(draftQuery.data)
  }, [draftQuery.data, embed])

  useEffect(() => {
    document.title = renderable ? `${renderable.title} — ${brand}` : `${brand} — ${es.home.title}`
  }, [renderable, brand])

  const resolvedBubbles = moodle.resolved?.bubbles
  const activities = moodle.activities
  const bubbles = useMemo(() => {
    const own = renderable?.bubbles ?? NO_BUBBLES
    return simCompleted
      ? own.map((bubble) =>
          isContentBubble(bubble) ? bubble : { ...bubble, status: 'complete' as const }
        )
      : own
  }, [renderable, simCompleted])

  const resolvedByBubbleId = useMemo(
    () => new Map<string, ResolvedBubble>((resolvedBubbles ?? []).map((rb) => [rb.bubbleId, rb])),
    [resolvedBubbles]
  )
  const moodleStatus = moodle.resolved?.moodleStatus ?? null

  const levelNotSaved =
    showPublished && publishedQuery.error instanceof ApiError && publishedQuery.error.status === 404
  // With several levels, one empty level is not the course's whole content: the
  // student is told in the app and can go to another level.
  const onlyLevelIsEmpty =
    renderable !== null && bubbles.length === 0 && !publishedSiblingsQuery.isPending
      ? siblingLevels.length <= 1
      : false
  const levelTitleById = useMemo(
    () => new Map(siblingLevels.map((level) => [level.id, level.title])),
    [siblingLevels]
  )
  const getModname = (bubble: { activityId: number | null }) =>
    bubble.activityId === null
      ? undefined
      : activities.find((a) => a.activityId === bubble.activityId)?.modname

  return {
    mapQuery,
    draft: draftQuery.data,
    storedBubbles: storedRenderable?.bubbles,
    skins: skinsQuery.data?.items ?? [],
    renderable,
    moodle,
    moodleCourseId,
    activities,
    bubbles,
    resolvedByBubbleId,
    moodleStatus,
    siblingLevels,
    currentLevelIndex,
    prevLevel,
    nextLevel,
    levelTitleById,
    theme,
    themedSkins,
    levelNotSaved,
    onlyLevelIsEmpty,
    getModname,
  }
}

export type Level = ReturnType<typeof useLevel>
