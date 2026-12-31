import { useSyncExternalStore } from 'react'

// What the guided tour tells the rest of the HUD, and what the HUD can ask of it. Module state
// with listeners, so the menus and the tour do not have to know each other.

let running = false
let requests = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

// The tour is on screen: the controls under it wait.
export const setTourRunning = (next: boolean) => {
  if (next === running) return
  running = next
  emit()
}

export const useTourRunning = (): boolean => useSyncExternalStore(subscribe, () => running)

// "Guía del mapa": ask the tour to start again from the first step.
export const requestTour = () => {
  requests += 1
  emit()
}
export const useTourRequests = (): number => useSyncExternalStore(subscribe, () => requests)
