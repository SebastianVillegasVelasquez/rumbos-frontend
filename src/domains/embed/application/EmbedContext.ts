import { createContext, useContext } from 'react'
import type { AuthRole } from '../../../shared/model/auth.ts'
import type { FlowMethod, HostMode, NoContentReason } from '../domain/protocol.ts'

// Present only under the /embed route; null means the standalone app.
export interface EmbedContextValue {
  role: AuthRole
  // The mode of the UI, decided by the host: "editor" only for a user whose role
  // is editor while Moodle's editing mode is on (host-init.mode). Otherwise the
  // app renders what students see, even for an editor.
  mode: HostMode
  courseId: number
  // Tell the host to open an activity. Only the cmid travels: the host looks
  // the URL up in its own state, the app never builds or sends one.
  openActivity: (cmid: number) => void
  // Contract v5.4, editor mode: ask the host to open the activity's settings
  // page in a new tab (cmid only). Hosts that predate v5.4 ignore it, so the UI
  // offers it only when useHostSupportsActivitySettings is true.
  openActivitySettings: (cmid: number) => void
  // Ask the host for a fresh CourseState (throttled).
  requestState: () => void
  requestFullscreen: (on: boolean) => void
  // Contract v5.10: ask the host to open the virtual tutor. No URL and no payload; only
  // offered when the host announced capabilities.tutor.
  openTutor: () => void
  // Contract v5.14: ask the host to open the Brújula panel. No payload; only offered when the host
  // announced capabilities.brujula.
  openBrujula: () => void
  // Contract v5.14: tell the host the user finished or skipped a version of the guided tour, so it
  // remembers it for them. Fire and forget; only sent when capabilities.tour is on.
  reportTourDone: (version: number) => void
  // Contract v5.11: ask the host to open a course activity in its overlay (the cmid only; the
  // host validates it and builds the address). Only offered when capabilities.activity is on.
  openFlowActivity: (cmid: number) => void
  // Contract v5.15: ask the host for the file of a resource to show inside the app's own page (the
  // cmid only), and tell it the student is done with it. Only offered when capabilities.embed is on.
  embedFlowActivity: (cmid: number) => void
  finishEmbeddedActivity: (cmid: number) => void
  // Contract v5.11, editor mode: ask the host for the course's activities (capabilities.activities).
  requestActivities: () => void
  // Contract v5.5. Idempotent: safe to call from an effect on every render.
  reportNoContent: (reason: NoContentReason) => void
  reportPreferredSize: (aspectRatio: number) => void
  // Contract v5.7, editor mode: ask the host for completion counts (optionally
  // for one group). Does nothing in a student session.
  requestStats: (groupId?: number) => void
  // Contract v5.8, the welcome flow. The progress lives in Moodle: these only
  // ask and tell, and a host that predates v5.8 ignores them (the player then
  // falls back to its local flag after a timeout).
  requestFlowProgress: (mapId: string) => void
  reportFlowStepDone: (mapId: string, stepKey: string, revision: number, method: FlowMethod) => void
  requestQuizResult: (cmid: number) => void
  // Contract v5.18: ask whether the user can enter the course of the next level, and go there (null:
  // the site's chain of levels says which). Only offered when capabilities.nextLevel is on.
  requestNextLevel: (courseId: number | null) => void
  openNextLevel: (courseId: number | null) => void
  // Editor mode only: resets the own progress of the current user on that map.
  resetFlowProgress: (mapId: string) => void
}

export const EmbedContext = createContext<EmbedContextValue | null>(null)

export const useEmbed = () => useContext(EmbedContext)
