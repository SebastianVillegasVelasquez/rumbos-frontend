import type { VisualState } from '../../../features/course-map/visualState.ts'

// The guided tour of the map: which steps there are for this map, in order. Pure, so a test
// can check every combination. Each step either points at a control (found by its
// `data-tour` attribute), at a real bubble of one state, or at nothing.

// Bump it when the tour changes enough to be worth showing again: a user who finished an older
// version sees the new one once (the host remembers the highest version they finished).
export const TOUR_VERSION = 1

export type TourPart = 'buttons' | 'bubbles' | 'goal'

export type TourStepId =
  | 'menu'
  | 'levels'
  | 'quests'
  | 'trainer'
  | 'tutor'
  | 'brujula'
  | 'settings'
  | 'replay'
  | 'tools'
  | 'zoomIn'
  | 'zoomOut'
  | 'view'
  | 'fullscreen'
  | 'music'
  | 'bubbles'
  | 'locked'
  | 'next'
  | 'inProgress'
  | 'complete'
  | 'goal'

// The bubble states the tour explains. They are the app's own (see course-map/visualState.ts);
// `next` is shown through the "Continuar" button, which is how the map says which one follows.
export type TourBubbleState = Extract<VisualState, 'locked' | 'inProgress' | 'complete'>

export interface TourStep {
  id: TourStepId
  part: TourPart
  // The group of buttons that must be unfolded to show the control; null when none.
  fan: 'menu' | 'tools' | null
  // A real bubble of this state is pointed at when one is on screen.
  bubbleState?: TourBubbleState | 'any'
}

// What this map offers. Every flag is a control that may or may not be on the screen.
export interface TourContext {
  levels: boolean
  trainer: boolean
  tutor: boolean
  brujula: boolean
  zoom: boolean
  view: boolean
  fullscreen: boolean
  music: boolean
  // The "Continuar" button that names the next activity.
  continueButton: boolean
  // The states the map's bubbles are in right now (the tour explains "locked" only where a
  // bubble is locked; "in progress" and "complete" will happen, so they are always explained).
  bubbleStates: ReadonlySet<VisualState>
}

const button = (id: TourStepId, fan: TourStep['fan']): TourStep => ({ id, part: 'buttons', fan })

export const buildTourSteps = (context: TourContext): TourStep[] => {
  const steps: TourStep[] = [
    button('menu', null),
    ...(context.levels ? [button('levels', 'menu')] : []),
    button('quests', 'menu'),
    ...(context.trainer ? [button('trainer', 'menu')] : []),
    ...(context.tutor ? [button('tutor', 'menu')] : []),
    ...(context.brujula ? [button('brujula', 'menu')] : []),
    button('settings', 'menu'),
    button('replay', 'menu'),
    button('tools', null),
    ...(context.zoom ? [button('zoomIn', 'tools'), button('zoomOut', 'tools')] : []),
    ...(context.view ? [button('view', 'tools')] : []),
    ...(context.fullscreen ? [button('fullscreen', 'tools')] : []),
    ...(context.music ? [button('music', 'tools')] : []),
    { id: 'bubbles', part: 'bubbles', fan: null, bubbleState: 'any' },
    ...(context.bubbleStates.has('locked')
      ? [{ id: 'locked', part: 'bubbles', fan: null, bubbleState: 'locked' } as TourStep]
      : []),
    ...(context.continueButton ? [{ id: 'next', part: 'bubbles', fan: null } as TourStep] : []),
    { id: 'inProgress', part: 'bubbles', fan: null, bubbleState: 'inProgress' },
    { id: 'complete', part: 'bubbles', fan: null, bubbleState: 'complete' },
    { id: 'goal', part: 'goal', fan: null },
  ]
  return steps
}

// Moving through the steps. `index` is where the tour is; `finished` is set by finishing or
// skipping it, whichever the user did.
export interface TourState {
  index: number
  finished: boolean
  // Which way it last moved, to know where to go on when a control is not on this screen.
  direction: 1 | -1
}

export type TourAction = { type: 'next' } | { type: 'back' } | { type: 'end' } | { type: 'restart' }

export const initialTourState: TourState = { index: 0, finished: false, direction: 1 }

export const tourReducer = (state: TourState, action: TourAction, count: number): TourState => {
  switch (action.type) {
    case 'next':
      return state.index >= count - 1
        ? { ...state, finished: true }
        : { ...state, index: state.index + 1, direction: 1 }
    case 'back':
      return { ...state, index: Math.max(0, state.index - 1), direction: -1 }
    case 'end':
      return { ...state, finished: true }
    case 'restart':
      return initialTourState
  }
}
