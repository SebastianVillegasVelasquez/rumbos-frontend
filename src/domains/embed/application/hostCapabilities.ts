import { useSyncExternalStore } from 'react'
import {
  NO_CAPABILITIES,
  NO_PREFERENCES,
  type HostCapabilities,
  type HostPreferences,
} from '../domain/protocol.ts'

// What the host announced in host-init (contract v5.10). Module state, like the other
// host facts, because the session writes it from a message listener. A host that
// predates v5.10 announces nothing, and nothing is on.

let current: HostCapabilities = NO_CAPABILITIES
let preferences: HostPreferences = NO_PREFERENCES
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const getHostCapabilities = () => current

export const setHostCapabilities = (next: HostCapabilities) => {
  if (
    next.tutor === current.tutor &&
    next.activities === current.activities &&
    next.activity === current.activity &&
    next.brujula === current.brujula &&
    next.tour === current.tour &&
    next.embed === current.embed &&
    next.nextLevel === current.nextLevel
  )
    return
  current = next
  listeners.forEach((listener) => listener())
}

export const useHostTutorAvailable = () =>
  useSyncExternalStore(
    subscribe,
    () => current.tutor,
    () => false
  )

// Contract v5.11. `activity`: the host opens a course activity from a flow step; `activities`:
// it also lists them, for a map editor's step picker.
export const useHostActivityAvailable = () =>
  useSyncExternalStore(
    subscribe,
    () => current.activity,
    () => false
  )

export const useHostActivitiesListable = () =>
  useSyncExternalStore(
    subscribe,
    () => current.activities,
    () => false
  )

// Contract v5.15: the host hands over the file of a resource, to show inside the closing sheet.
export const useHostEmbedAvailable = () =>
  useSyncExternalStore(
    subscribe,
    () => current.embed,
    () => false
  )

// Contract v5.18: the host can say which course follows this level and go there.
export const useHostNextLevelAvailable = () =>
  useSyncExternalStore(
    subscribe,
    () => current.nextLevel,
    () => false
  )

// Contract v5.14: Brújula is on the page and the host opens its panel.
export const useHostBrujulaAvailable = () =>
  useSyncExternalStore(
    subscribe,
    () => current.brujula,
    () => false
  )

// Contract v5.14: whether the host remembers the guided tour for the user, and what it holds.
export const getHostTour = () => ({ remembers: current.tour, done: preferences.mapTour })
export const setHostPreferences = (next: HostPreferences) => {
  preferences = next
}

// The host closed the tutor: whoever opened it takes focus back.
const closedListeners = new Set<() => void>()
export const subscribeHostTutorClosed = (listener: () => void) => {
  closedListeners.add(listener)
  return () => void closedListeners.delete(listener)
}
export const notifyHostTutorClosed = () => closedListeners.forEach((listener) => listener())

// The host minimized the Brújula panel: whoever opened it takes focus back.
const brujulaClosedListeners = new Set<() => void>()
export const subscribeHostBrujulaClosed = (listener: () => void) => {
  brujulaClosedListeners.add(listener)
  return () => void brujulaClosedListeners.delete(listener)
}
export const notifyHostBrujulaClosed = () =>
  brujulaClosedListeners.forEach((listener) => listener())
