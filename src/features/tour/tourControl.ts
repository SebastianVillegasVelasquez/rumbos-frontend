import { useSyncExternalStore } from 'react'

// What the guided tour tells the rest of the HUD, and what the HUD can ask of it. Module state
// with listeners, like the other small shared facts (see hud/coachTarget.ts), so the groups of
// buttons and the tour do not have to know each other.

export type TourFan = 'menu' | 'tools' | null

interface TourControl {
  // The tour is on screen: the groups of buttons must not fold by themselves.
  running: boolean
  // The group the current step needs unfolded.
  fan: TourFan
}

let control: TourControl = { running: false, fan: null }
let requests = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const setTourControl = (next: TourControl) => {
  if (next.running === control.running && next.fan === control.fan) return
  control = next
  emit()
}

export const useTourControl = (): TourControl => useSyncExternalStore(subscribe, () => control)

// "Ver el recorrido": ask the tour to start again from the first step.
export const requestTour = () => {
  requests += 1
  emit()
}
export const useTourRequests = (): number => useSyncExternalStore(subscribe, () => requests)
