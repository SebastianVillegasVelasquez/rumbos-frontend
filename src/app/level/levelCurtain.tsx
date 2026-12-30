import type { AudioTrack } from '../../domains/audio/index.ts'
import { useFullscreenEntry } from '../../domains/embed/index.ts'
import { LazyWelcomeCurtain, LazyWelcomeFlow } from '../../domains/welcome/ui/index.ts'
import { simWelcomeDone } from '../../domains/assessment/index.ts'
import { useWelcome, welcomeTitle } from '../../domains/welcome/index.ts'
import type { ReactNode } from 'react'
import { es } from '../../i18n/es.ts'
import type { ExitPreview } from '../shell/viewMode.ts'
import type { Journey } from './useJourney.ts'
import type { Level } from './useLevel.ts'
import type { Simulation } from './useSimulation.ts'

// What covers the stage before the map: the welcome flow, the legacy curtain or, in a
// simulation, its own flow. Not a component: the stage asks whether there is one.
export const levelCurtain = ({
  renderable,
  welcomeState,
  journey: { simWelcome, flowSimulation },
  simulation: { sim, updateSim },
  hostCourseName,
  audioTrack,
  exitPreview,
  curtainFullscreen,
}: {
  renderable: NonNullable<Level['renderable']>
  welcomeState: ReturnType<typeof useWelcome>
  journey: Journey
  simulation: Simulation
  hostCourseName: string | null
  audioTrack: AudioTrack | null
  exitPreview: ExitPreview
  curtainFullscreen: ReturnType<typeof useFullscreenEntry>
}): ReactNode => {
  // A simulation plays the welcome flow of its own, with the check-in in it.
  if (sim)
    return sim.phase === 'welcome' ? (
      <LazyWelcomeFlow
        key={`${renderable.id}:sim:${sim.run}`}
        steps={simWelcome.steps}
        mode="preview"
        entries={[]}
        persistence={null}
        documents={renderable.welcomeDocuments ?? []}
        courseName={hostCourseName?.trim() || renderable.title}
        imageUrl={renderable.imageUrl}
        hasMusic={false}
        simulation={flowSimulation}
        onFinish={() => updateSim(simWelcomeDone)}
      />
    ) : null
  const flowGate = welcomeState.flow
  const flowSteps = welcomeState.welcome.steps
  const audioForWelcome = audioTrack
    ? {
        title: audioTrack.title,
        coverUrl: audioTrack.coverUrl,
        startAfterInteraction: audioTrack.startAfterInteraction,
      }
    : null
  // A configured flow takes the place of the legacy curtain. While the host is
  // asked where the progress is (up to 3 s) the stage is covered, so the map does
  // not flash before the flow.
  return flowGate && flowSteps ? (
    flowGate.state.status === 'run' ? (
      <LazyWelcomeFlow
        key={`${renderable.id}:${flowGate.state.mode}`}
        steps={flowGate.state.steps}
        mode={flowGate.state.mode}
        entries={flowGate.state.entries}
        persistence={flowGate.state.persistence}
        documents={renderable.welcomeDocuments ?? []}
        courseName={hostCourseName?.trim() || renderable.title}
        imageUrl={renderable.imageUrl}
        hasMusic={audioTrack !== null}
        track={audioForWelcome}
        onEnterFullscreen={curtainFullscreen}
        onFinish={flowGate.finish}
      />
    ) : flowGate.state.status === 'checking' ? (
      <div className="absolute inset-0 z-50 bg-ink" />
    ) : null
  ) : welcomeState.open ? (
    <LazyWelcomeCurtain
      key={renderable.id}
      welcome={welcomeState.welcome}
      title={welcomeTitle(welcomeState.welcome, es.welcome.defaultTitle, {
        courseName: hostCourseName,
        mapTitle: renderable.title,
      })}
      imageUrl={renderable.imageUrl}
      hasMusic={audioTrack !== null}
      track={audioForWelcome}
      onEnterFullscreen={curtainFullscreen}
      showSkip={exitPreview !== null}
      onDone={welcomeState.dismiss}
    />
  ) : null
}
