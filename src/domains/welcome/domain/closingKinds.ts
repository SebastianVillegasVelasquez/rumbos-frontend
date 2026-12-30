import {
  Award,
  FileText,
  Gamepad2,
  Headphones,
  PartyPopper,
  Play,
  Stamp,
  Target,
  type LucideIcon,
} from 'lucide-react'
import type { KeepsakeKind } from '../../suitcase/index.ts'
import type { WelcomeStep } from '../../../shared/model/welcome.ts'

// What each stop of the closing road is, and its icon. Shared by the road and by the suitcase
// the map opens, so both draw a keepsake the same way.
export type Kind =
  'welcome' | 'video' | 'pdf' | 'html' | 'certificate' | 'activity' | 'exam' | 'stamp' | 'quiz'

export const ICONS: Record<Kind, LucideIcon> = {
  welcome: PartyPopper,
  video: Play,
  pdf: FileText,
  html: Headphones,
  certificate: Award,
  activity: Gamepad2,
  exam: Target,
  stamp: Stamp,
  quiz: Gamepad2,
}

// What is unwrapped on arriving and put in the suitcase by hand. The rest goes in by itself: the
// exam when it is passed, the quiz and the stamp when the traveller walks on.
export const GIFTS: ReadonlySet<Kind> = new Set(['video', 'pdf', 'html', 'certificate', 'activity'])

// The same, for the suitcase's drawings.
export const keepsakeKind = (kind: Kind): KeepsakeKind => (kind === 'welcome' ? 'activity' : kind)

export const kindOf = (step: WelcomeStep, certificate: boolean): Kind => {
  // The current step's own player.
  if (certificate) return 'certificate'
  if (step.type === 'assessment') return 'exam'
  if (step.type === 'moodle_activity') return 'activity'
  return step.type in ICONS ? (step.type as Kind) : 'welcome'
}
