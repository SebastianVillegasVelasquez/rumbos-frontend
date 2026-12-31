// The guided tour of the map: which steps there are for this map, in order. Pure, so a test can
// check every combination. Few on purpose: what the student has to do, where the rest is, and the
// button that always knows what comes next. Every entry of the menus already says its name.

// Bump it when the tour changes enough to be worth showing again: a user who finished an older
// version sees the new one once (the host remembers the highest version they finished).
export const TOUR_VERSION = 2

// `stop` points at the student's bubble on the map; the others at the control with that
// `data-tour`.
export type TourStepId = 'stop' | 'menu' | 'tools' | 'next'

// What this map offers. Every flag is a control that may or may not be on the screen.
export interface TourContext {
  // The "Vista" button.
  tools: boolean
  // The "Continuar" button that names the next activity.
  continueButton: boolean
}

export const buildTourSteps = ({ tools, continueButton }: TourContext): TourStepId[] => [
  'stop',
  'menu',
  ...(tools ? (['tools'] as const) : []),
  // Last, so the tour ends on what to press.
  ...(continueButton ? (['next'] as const) : []),
]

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
