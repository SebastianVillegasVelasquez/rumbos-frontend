import { EditorShell, type RailItem } from '../domains/editor-shell/ui/index.ts'
import {
  readFullscreenOnOpen,
  readSection,
  rememberFullscreenOnOpen,
  rememberSection,
  resolveSection,
  SECTION_IDS,
  sectionsFor,
  type SectionId,
} from '../domains/editor-shell/index.ts'
import { StudentLevelsChrome } from '../domains/hud/ui/index.ts'
import {
  initialMapView,
  rememberMapView,
  type MapViewKind,
  cameraBridge,
} from '../domains/view3d/index.ts'
import { buildQuestEntries } from '../domains/quests/index.ts'
import { QuestLog } from '../domains/quests/ui/index.ts'
import { LazyContentEditor, LazyContentViewer } from '../domains/content/ui/index.ts'
import { isContentSeen } from '../domains/content/index.ts'
import { readResume } from '../domains/hud/index.ts'
import { LazyAudioControl } from '../domains/audio/ui/index.ts'
import {
  ACTIVITY_OPEN_MODE,
  createActivityOpener,
  continueTarget,
} from '../domains/course-map/index.ts'
import {
  ActivityModal,
  MapsHome,
  CourseLevels,
  WriteSyncHost,
  LazyBackgroundPicker,
  type MapCanvasControls,
  LazyPublicationBar,
} from '../domains/course-map/ui/index.ts'
import {
  useKeepStageThroughTab,
  useHostCourseName,
  useEmbed,
  RESERVED_CORNER_PX,
  getHostFullscreen,
  useHostFullscreen,
  useFullscreenEntry,
  useKeepStageThroughVideo,
} from '../domains/embed/index.ts'
import { useWelcome } from '../domains/welcome/index.ts'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Maximize2 } from 'lucide-react'
import { isContentBubble } from '../shared/model/content.ts'
import { viewerStorage } from '../shared/viewerStorage.ts'
import type { RenderableBubble as Bubble } from '../shared/model/bubbles.ts'
import type { MapInitialView } from '../shared/model/maps.ts'
import type { Activity } from '../shared/model/moodle.ts'
import { useRoute, type Route } from '../hooks/useRoute.ts'
import { Button } from '../components/ui/Button.tsx'
import { ToastProvider } from '../components/ui/Toast.tsx'
import { es } from '../i18n/es.ts'
import { isDataSaverActive } from '../fx/dataSaverStore.ts'
import { FpsMeter } from '../fx/FpsMeter.tsx'
import { LazyTransferMenu } from '../domains/transfer/ui/index.ts'
import { isFpsDebugEnabled } from '../fx/debug.ts'
import { AppHeader } from './shell/AppHeader.tsx'
import { LevelNav } from './shell/LevelNav.tsx'
import { initialViewMode, type ViewMode } from './shell/viewMode.ts'
import { useSimulation } from './level/useSimulation.ts'
import { NO_BUBBLES, useLevel } from './level/useLevel.ts'
import { useCompletion } from './level/useCompletion.ts'
import { useSavedView } from './level/useSavedView.ts'
import { useHostReports } from './level/useHostReports.ts'
import { useLevelEdits } from './level/useLevelEdits.ts'
import { useQuestsPanel } from './level/useQuestsPanel.ts'
import { useContentBubbles } from './level/useContentBubbles.ts'
import { unavailableReason } from './level/unavailableReason.ts'
import { useAudioTrack } from './level/useAudioTrack.ts'
import { useTrainerEntry } from './level/useTrainerEntry.ts'
import { useJourney } from './level/useJourney.ts'
import { useHeat } from './level/useHeat.ts'
import { useStops } from './level/useStops.ts'
import { AppearanceSection } from './level/AppearanceSection.tsx'
import { MapArea } from './level/MapArea.tsx'
import { Map3DArea } from './level/Map3DArea.tsx'
import { MapPane } from './level/MapPane.tsx'
import { StudentView } from './level/StudentView.tsx'
import { levelCurtain } from './level/levelCurtain.tsx'
import { editorSections } from './level/editorSections.tsx'
import { continueActionOf } from './level/continueAction.ts'

document.title = `${es.app.wordmark} — ${es.home.title}`

function App() {
  return (
    <ToastProvider>
      <AppShell />
      <WriteSyncHost />
      {isFpsDebugEnabled() && <FpsMeter />}
    </ToastProvider>
  )
}

export function AppShell() {
  // Under /embed the course is fixed by the token, the route lives in memory
  // (a guest must not push history entries onto the host page) and the
  // person's role decides the view: students only ever see the published map.
  const embed = useEmbed()
  // A video leaving its own fullscreen must not take the host's stage with it.
  useKeepStageThroughVideo(embed)
  useKeepStageThroughTab(embed)
  const fixedHome = useMemo<Route | undefined>(
    () =>
      embed ? { name: 'course', moodleCourseId: embed.courseId, forceEntry: false } : undefined,
    [embed]
  )
  const [route, navigate] = useRoute(fixedHome)
  // Embedded, the host decides whether this is the editor's UI (embed.mode): in
  // student mode the app shows the saved map and no editor UI, even to an editor.
  const hostStudentMode = embed?.mode === 'student'
  const [chosenViewMode, setViewMode] = useState<ViewMode>(() =>
    embed ? (embed.mode === 'editor' ? 'edit' : 'published') : initialViewMode()
  )
  const viewMode: ViewMode = hostStudentMode ? 'published' : chosenViewMode
  // The iframe's height is the host's call (80dvh on phones, the whole screen
  // in fullscreen): size to the viewport it actually has.
  const shellHeight = embed ? 'h-dvh' : 'h-screen'
  const isFullscreen = useHostFullscreen()
  // The host owns leaving fullscreen (its exit control sits in the top-right
  // corner, above the app) and tells us when it ends; the app only asks to
  // enter, and never assumes it got there before the host says so.
  const fullscreenControl =
    embed && !isFullscreen ? (
      <Button variant="surface" size="sm" onClick={() => embed.requestFullscreen(true)}>
        <Maximize2 size={16} strokeWidth={2.5} aria-hidden />
        {es.embed.fullscreen}
      </Button>
    ) : null
  // An editor looking at the student view needs a way back to editing now that
  // the header is gone. Never offered to students.
  const exitPreview =
    !hostStudentMode && viewMode !== 'edit'
      ? {
          label: viewMode === 'preview' ? es.hud.previewExit : es.hud.publishedExit,
          onExit: () => setViewMode('edit'),
        }
      : null
  const [cachedNoticeDismissed, setCachedNoticeDismissed] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [focusBubbleId, setFocusBubbleId] = useState<string | null>(null)
  // Data saver does not start the 3D world by itself: a remembered 3D choice is
  // set aside (an explicit ?view=3d link or the toggle still work).
  const [mapView, setMapView] = useState<MapViewKind>(() =>
    isDataSaverActive() && !new URLSearchParams(window.location.search).has('view')
      ? '2d'
      : initialMapView()
  )
  // The editor's rail picks what the content area shows; the last choice is remembered.
  const [chosenSection, setChosenSection] = useState<SectionId>(() =>
    readSection(viewerStorage(), SECTION_IDS)
  )
  const [appearanceDirty, setAppearanceDirty] = useState(false)
  // Asking the host for the stage when the editor opens is the default; the ⋯ menu turns it off.
  const [fullscreenOnOpen, setFullscreenOnOpen] = useState(() =>
    readFullscreenOnOpen(viewerStorage())
  )
  const [isBackgroundPickerOpen, setIsBackgroundPickerOpen] = useState(false)
  // Written on every MapCanvas viewport tick (see onViewportChange below),
  // read once when the appearance studio's "usar vista actual" is clicked -
  // a ref, not state, so panning/zooming never re-renders AppShell.
  const latestViewportRef = useRef<MapInitialView | null>(null)

  const isEditor = viewMode === 'edit'
  // A long editing task is better on the whole stage: ask the host once when the editor
  // opens. Leaving it is the editor's call (the host's own control) and is never undone,
  // except for a PDF opened in another tab (see useKeepStageThroughTab).
  const requestStage = embed?.mode === 'editor' ? embed.requestFullscreen : null
  const askedStageRef = useRef(false)
  useEffect(() => {
    if (askedStageRef.current || !requestStage || !isEditor || !fullscreenOnOpen) return
    askedStageRef.current = true
    if (!getHostFullscreen()) requestStage(true)
  }, [requestStage, isEditor, fullscreenOnOpen])
  // Students and the editor's previews get the immersive stage, no header.
  const immersive = !isEditor
  const mapControlsRef = useRef<MapCanvasControls>(null)
  // The level the student had open last time, honored once at the start.
  const [resumeLevelId, setResumeLevelId] = useState<string | null>(() =>
    embed && embed.mode === 'student' && route.name === 'course'
      ? readResume(viewerStorage(), route.moodleCourseId).lastMapId
      : null
  )
  const handleResumeHandled = useCallback(() => setResumeLevelId(null), [])
  const showPublished = viewMode === 'published'

  const changeMapView = (next: MapViewKind) => {
    setMapView(next)
    rememberMapView(next)
  }

  const courseMapId = route.name === 'map' ? route.mapId : null
  const canSimulate = exitPreview !== null && embed?.role === 'editor'
  const simulation = useSimulation({ courseMapId, canSimulate })
  const { sim, simulating } = simulation
  const simCompleted = sim?.contentDone === true

  const level = useLevel({
    courseMapId,
    showPublished,
    isEditor,
    hostStudentMode,
    embed,
    simCompleted,
  })
  const {
    renderable,
    moodle,
    moodleCourseId,
    activities,
    bubbles,
    resolvedByBubbleId,
    siblingLevels,
    prevLevel,
    nextLevel,
    levelNotSaved,
    onlyLevelIsEmpty,
    getModname,
  } = level
  useHostReports({ embed, hostStudentMode, renderable, levelNotSaved, onlyLevelIsEmpty })
  const edits = useLevelEdits(courseMapId, bubbles.length)
  const { createBubble, updateBubble } = edits
  const quests = useQuestsPanel()

  // Embedded, the host opens the activity: only its cmid is sent, never a URL.
  const openActivity = useMemo(
    () =>
      embed
        ? (activity: Activity) => embed.openActivity(activity.activityId)
        : createActivityOpener(ACTIVITY_OPEN_MODE, setSelectedActivity),
    [embed, setSelectedActivity]
  )

  // The welcome curtain goes first: an auto-opening content waits for it to close.
  const welcomeState = useWelcome({
    mapId: renderable?.id ?? null,
    settings: renderable?.settings.welcome,
    isEditorMode: isEditor,
    isPreview: exitPreview !== null,
    noContent: levelNotSaved || onlyLevelIsEmpty,
  })
  const content = useContentBubbles({
    courseMapId,
    storedBubbles: level.storedBubbles,
    bubbles,
    exitPreview,
    autoOpen: immersive && !exitPreview && !welcomeState.open,
    createBubble,
    updateBubble,
  })
  const { shownContentBubble, contentEditor, setContentEditor, editedBubble } = content

  // In an editor's preview of the student view, a bubble opens nothing in Moodle by itself:
  // it says so, and opening for real is a choice that says what it records.
  const [previewedActivity, setPreviewedActivity] = useState<Activity | null>(null)
  if (previewedActivity && exitPreview === null) setPreviewedActivity(null)
  const openStop = (activity: Activity) =>
    embed && exitPreview !== null ? setPreviewedActivity(activity) : openActivity(activity)
  const handleBubbleClick = (bubble: Bubble) => {
    if (isContentBubble(bubble)) {
      content.openContent(bubble)
      return
    }
    stops.enter(bubble)
  }
  const getUnavailableReason = (bubble: Bubble) =>
    unavailableReason(bubble, moodle, resolvedByBubbleId.get(bubble.id), Boolean(embed))

  // The activity of the stop being visited, for what must not talk over it.
  const visitingRef = useRef<number | null>(null)
  const completion = useCompletion({
    level,
    courseMapId,
    embed,
    isEditor,
    simulating,
    simCompleted,
    visiting: (cmid) => visitingRef.current === cmid,
  })
  const { getAvailabilityForBubble, progress, mapMode, configureCompletion } = completion
  const questGroups = buildQuestEntries({
    bubbles: immersive ? bubbles : NO_BUBBLES,
    mode: mapMode,
    availabilityOf: getAvailabilityForBubble,
    activityOf: (bubble) => resolvedByBubbleId.get(bubble.id)?.activity,
    seenOf: (bubble) =>
      bubble.content ? isContentSeen(viewerStorage(), bubble.id, bubble.content) : false,
  })
  const nextTarget = immersive
    ? continueTarget(bubbles, mapMode, getAvailabilityForBubble, 'student')
    : null
  const nextTargetName = nextTarget
    ? activities.find((a) => a.activityId === nextTarget.activityId)?.name
    : undefined
  // Editors and the preview are told when the music file is missing; students
  // never are (their control just does not appear).
  const audioDiagnostics = exitPreview !== null || embed?.mode === 'editor'
  const audioTrack = useAudioTrack(renderable?.audio ?? null, audioDiagnostics)
  const hostCourseName = useHostCourseName()
  const curtainFullscreen = useFullscreenEntry(embed)
  const flowGate = welcomeState.flow
  const trainer = useTrainerEntry({
    trainerOn: Boolean(renderable?.settings.trainer?.enabled),
    immersive,
    exitPreview,
    welcomePending:
      flowGate !== null &&
      (flowGate.state.status === 'run' || flowGate.state.status === 'checking'),
  })
  const journey = useJourney({
    level,
    simulation,
    courseMapId,
    canSimulate,
    embed,
    immersive,
    exitPreview,
    welcomeState,
    trainerOpen: trainer.trainerOpen,
    progress,
  })
  const stops = useStops({
    level,
    embed,
    live: embed !== null && immersive && exitPreview === null && !simulating,
    free:
      !welcomeState.open &&
      !journey.stageTaken &&
      !journey.journeyBlocked &&
      shownContentBubble === null,
    previewing: embed !== null && exitPreview !== null,
    controlsRef: mapControlsRef,
    getAvailability: getAvailabilityForBubble,
    nextName: nextTargetName ?? null,
    onOpen: openStop,
    onNext: () => {
      if (!nextTarget) return
      quests.setActiveQuestBubbleId(nextTarget.id)
      setFocusBubbleId(nextTarget.id)
    },
  })
  const visitedId = stops.current?.visit.bubbleId
  useEffect(() => {
    visitingRef.current = bubbles.find((bubble) => bubble.id === visitedId)?.activityId ?? null
  })
  const continueAction = continueActionOf({
    allComplete: progress.allComplete,
    openFarewell: journey.openFarewell,
    openNextLevel: nextLevel ? () => navigate({ name: 'map', mapId: nextLevel.id }) : null,
    target:
      nextTarget && nextTargetName
        ? {
            name: nextTargetName,
            open: () => {
              quests.setActiveQuestBubbleId(nextTarget.id)
              handleBubbleClick(nextTarget)
            },
          }
        : null,
  })
  const { savedView, resumeViewRef } = useSavedView(renderable, immersive)
  // 3D is for students and the editor's preview; editing stays on the 2D map.
  const view3d = renderable?.view3d ?? null
  const show3d = !isEditor && view3d !== null && mapView === '3d'
  const camera3d = useSyncExternalStore(cameraBridge.subscribeState, cameraBridge.getState)

  const heat = useHeat({
    embed,
    courseMapId,
    show3d,
    startsOn: chosenSection === 'heat',
    bubbles,
    resolvedByBubbleId,
  })
  const setSection = (next: SectionId) => {
    setChosenSection(next)
    rememberSection(next, viewerStorage())
    // The heat map's own section is where it gets switched on.
    if (next === 'heat') heat.setHeatWanted(true)
  }

  // Embedded in student mode there is no mode switch: only the saved map is shown.
  const headerViewMode = hostStudentMode ? undefined : viewMode
  // Embedded, "home" is the course's level picker; with a single level there is
  // nowhere to go back to.
  const goHome = embed && siblingLevels.length <= 1 ? undefined : () => navigate({ name: 'home' })

  // Sections this editor can open (the heat map needs the host; levels need a course).
  const availableSections = sectionsFor({
    heat: heat.heatAvailable,
    levels: moodleCourseId !== null,
  })
  const section = resolveSection(chosenSection, availableSections)
  const unplacedCount = activities.filter((activity) => !activity.placed).length
  const railItems: RailItem[] = availableSections.map((id) => ({
    id,
    badge: id === 'activities' ? unplacedCount : undefined,
    attention: id === 'appearance' ? appearanceDirty : undefined,
  }))
  const openLevel = (id: string) => {
    setSection('map')
    navigate({ name: 'map', mapId: id })
  }
  const toggleFullscreenOnOpen = () => {
    rememberFullscreenOnOpen(!fullscreenOnOpen, viewerStorage())
    setFullscreenOnOpen(!fullscreenOnOpen)
  }

  if (route.name === 'home') {
    return (
      <div className={`flex ${shellHeight} flex-col`}>
        <AppHeader onHome={() => navigate({ name: 'home' })} />
        <MapsHome
          onOpen={(id) => navigate({ name: 'map', mapId: id })}
          onOpenCourse={(moodleCourseId) =>
            navigate({ name: 'course', moodleCourseId, forceEntry: true })
          }
        />
      </div>
    )
  }

  if (route.name === 'course') {
    return (
      <div className={`relative flex ${shellHeight} flex-col`}>
        {immersive ? (
          <StudentLevelsChrome
            exitPreview={exitPreview}
            onEnterFullscreen={embed && !isFullscreen ? () => embed.requestFullscreen(true) : null}
          />
        ) : (
          <AppHeader
            onHome={() => navigate({ name: 'home' })}
            viewMode={headerViewMode}
            onViewModeChange={setViewMode}
            transferMenu={
              isEditor ? (
                <LazyTransferMenu
                  moodleCourseId={route.moodleCourseId}
                  onOpenLevel={(id) => navigate({ name: 'map', mapId: id })}
                />
              ) : undefined
            }
            fullscreenControl={fullscreenControl}
            reserveCorner={isFullscreen}
          />
        )}
        <CourseLevels
          moodleCourseId={route.moodleCourseId}
          viewMode={viewMode}
          onOpenLevel={(id) => navigate({ name: 'map', mapId: id })}
          resumeLevelId={resumeLevelId}
          onResumeHandled={handleResumeHandled}
        />
      </div>
    )
  }

  const clearFocus = () => setFocusBubbleId(null)
  const addContentAt = content.contentSupported
    ? (x: number, y: number) => setContentEditor({ mode: 'create', x, y })
    : undefined
  const mapArea = (layout?: { guardCompact: boolean }) => (
    <MapArea
      level={level}
      edits={edits}
      isEditor={isEditor}
      hostStudentMode={hostStudentMode}
      showPublished={showPublished}
      embed={embed}
      guardCompact={layout?.guardCompact}
      progress={progress}
      celebrate={completion.celebrate}
      holdCelebration={stops.current !== null}
      onOpenKeepsakes={
        journey.studentJourney && journey.bag.length > 0
          ? () => journey.setSuitcaseOpen(true)
          : undefined
      }
      controlsRef={mapControlsRef}
      configureCompletion={configureCompletion}
      heat={heat.heatOn ? (heat.heatOverlay ?? undefined) : undefined}
      savedView={savedView}
      onView={(mapId, view) => {
        latestViewportRef.current = view
        resumeViewRef.current = { mapId, view }
      }}
      onNewContent={addContentAt}
      onEditContent={(bubble) => setContentEditor({ mode: 'edit', bubbleId: bubble.id })}
      onBubbleClick={handleBubbleClick}
      getUnavailableReason={getUnavailableReason}
      getAvailability={getAvailabilityForBubble}
      focusBubbleId={focusBubbleId}
      onFocusHandled={clearFocus}
      onHome={() => navigate({ name: 'home' })}
    />
  )
  const map3d = () =>
    renderable &&
    view3d && (
      <Map3DArea
        renderable={renderable}
        view3d={view3d}
        moodle={moodle}
        onOpenBubble={handleBubbleClick}
        getUnavailableReason={getUnavailableReason}
        focusBubbleId={focusBubbleId}
        onFocusHandled={clearFocus}
        onBackTo2d={() => changeMapView('2d')}
      />
    )

  const mapPane = (
    <MapPane
      isEditor={isEditor}
      immersive={immersive}
      notices={completion.notices}
      untrackedCount={completion.untrackedCount}
      moodleStatus={level.moodleStatus}
      onRetryMoodle={moodle.refetchResolved}
      saveErrorMessage={edits.saveErrorMessage}
      dismissSaveError={edits.dismissSaveError}
      cachedNoticeDismissed={cachedNoticeDismissed}
      setCachedNoticeDismissed={setCachedNoticeDismissed}
      heat={heat}
      configureCompletion={configureCompletion}
    >
      {immersive && renderable ? (
        <StudentView
          renderable={renderable}
          level={level}
          embed={embed}
          exitPreview={exitPreview}
          isFullscreen={isFullscreen}
          hostCourseName={hostCourseName}
          trainer={trainer}
          simulation={simulation}
          journey={journey}
          contentOpen={Boolean(shownContentBubble)}
          stops={stops}
          previewedActivity={previewedActivity}
          setPreviewedActivity={setPreviewedActivity}
          openActivity={openActivity}
          onHome={() => navigate({ name: 'home' })}
          progress={progress}
          questsOpen={quests.questsOpen}
          onToggleQuests={quests.toggleQuests}
          questsPanel={({ compact, bottomOffset }) => (
            <QuestLog
              open={quests.questsOpen}
              compact={compact}
              bottomOffset={bottomOffset}
              groups={questGroups}
              progress={progress}
              activeBubbleId={quests.activeQuestBubbleId}
              onFocusBubble={(bubbleId) => {
                quests.setActiveQuestBubbleId(bubbleId)
                setFocusBubbleId(bubbleId)
              }}
              onOpenBubble={(bubbleId) => {
                const bubble = bubbles.find((item) => item.id === bubbleId)
                if (bubble) handleBubbleClick(bubble)
              }}
              onClose={quests.closeQuests}
              onResetView={show3d ? undefined : () => mapControlsRef.current?.resetToInitial()}
            />
          )}
          view={view3d ? { value: show3d ? '3d' : '2d', onChange: changeMapView } : null}
          zoom={
            show3d
              ? {
                  zoomIn: () => cameraBridge.command('zoom-in'),
                  zoomOut: () => cameraBridge.command('zoom-out'),
                  canZoomIn: camera3d.canZoomIn,
                  canZoomOut: camera3d.canZoomOut,
                }
              : {
                  zoomIn: () => mapControlsRef.current?.zoomIn(),
                  zoomOut: () => mapControlsRef.current?.zoomOut(),
                }
          }
          show3d={show3d}
          curtain={levelCurtain({
            renderable,
            welcomeState,
            journey,
            simulation,
            hostCourseName,
            audioTrack,
            exitPreview,
            curtainFullscreen,
          })}
          onShowWelcome={welcomeState.reopen}
          audio={
            audioTrack ? (
              <LazyAudioControl track={audioTrack} diagnostics={audioDiagnostics} />
            ) : null
          }
          continueAction={continueAction}
        >
          {(layout) => (show3d && view3d ? map3d() : mapArea(layout))}
        </StudentView>
      ) : show3d && renderable && view3d ? (
        map3d()
      ) : (
        mapArea()
      )}
    </MapPane>
  )

  const sections = editorSections({
    level,
    edits,
    heat,
    courseMapId,
    section,
    setSection,
    viewMode,
    openLevel,
    onAddContent: addContentAt && (() => addContentAt(0.5, 0.5)),
    appearance: level.draft ? (
      <AppearanceSection
        draft={level.draft}
        skins={level.skins}
        activities={activities}
        active={section === 'appearance'}
        viewRef={latestViewportRef}
        onClose={() => setSection('map')}
        onAppearanceDirty={setAppearanceDirty}
        onChangeBackground={() => setIsBackgroundPickerOpen(true)}
        onPreview3d={() => {
          // The draft as a student would see it, in 3D.
          setSection('map')
          setViewMode('preview')
          changeMapView('3d')
        }}
      />
    ) : null,
    getAvailability: getAvailabilityForBubble,
    onSelectBubble: (bubble) => {
      setSection('map')
      setFocusBubbleId(bubble.id)
    },
    configureCompletion,
  })

  return (
    <div className={`flex ${shellHeight} flex-col`}>
      {isEditor ? (
        <EditorShell
          home={goHome}
          mapTitle={renderable?.title}
          levelNav={
            prevLevel || nextLevel ? (
              <LevelNav prevLevel={prevLevel} nextLevel={nextLevel} openLevel={openLevel} />
            ) : undefined
          }
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          publication={
            courseMapId ? (
              <LazyPublicationBar
                courseMapId={courseMapId}
                isSaving={edits.isSaving}
                menuExtra={
                  embed?.mode === 'editor'
                    ? [
                        {
                          label: es.shell.fullscreenOnOpen,
                          icon: <Maximize2 size={16} strokeWidth={2.5} aria-hidden />,
                          checked: fullscreenOnOpen,
                          onSelect: toggleFullscreenOnOpen,
                        },
                      ]
                    : []
                }
              />
            ) : null
          }
          onFullscreen={curtainFullscreen}
          reservedCorner={isFullscreen ? RESERVED_CORNER_PX : null}
          items={railItems}
          section={section}
          onSectionChange={setSection}
          sections={sections}
          map={mapPane}
        />
      ) : (
        mapPane
      )}

      {isEditor && contentEditor && (contentEditor.mode === 'create' || editedBubble) && (
        <LazyContentEditor
          key={editedBubble?.id ?? 'new'}
          initial={editedBubble?.content ?? null}
          widgetsEnabled={content.widgetsEnabled}
          otherBytes={content.otherContentBytes}
          saving={createBubble.isPending || updateBubble.isPending}
          error={content.contentError}
          onSave={content.saveContent}
          onCancel={content.closeContentEditor}
        />
      )}

      <LazyContentViewer
        content={journey.stageTaken ? null : (shownContentBubble?.content ?? null)}
        widgetsEnabled={content.widgetsEnabled}
        onClose={content.closeContent}
      />

      <ActivityModal activity={selectedActivity} onClose={() => setSelectedActivity(null)} />

      {isEditor && renderable && (
        <LazyBackgroundPicker
          open={isBackgroundPickerOpen}
          onOpenChange={setIsBackgroundPickerOpen}
          currentImageUrl={renderable.imageUrl}
          map={renderable}
          getModnameForBubble={getModname}
          onApply={edits.changeBackground}
        />
      )}
    </div>
  )
}

export default App
