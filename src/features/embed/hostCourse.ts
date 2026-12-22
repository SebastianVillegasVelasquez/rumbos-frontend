import { useSyncExternalStore } from 'react'

// The course's name, as the host sent it in host-init (contract v5.6). Plain
// text from a host we do not control: render it with React text nodes only.
// Null from a host that predates v5.6, or before the handshake. Dependency
// free, like hostOverlay.ts.
let current: string | null = null
const listeners = new Set<() => void>()

export const setHostCourseName = (next: string | null) => {
  if (next === current) return
  current = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useHostCourseName = () => useSyncExternalStore(subscribe, () => current)

// Whose passport this is (contract v5.16): the viewer's name and when they
// completed the course. Sent once with host-init; kept in memory only.
export interface HostHolder {
  userName: string | null
  courseCompletedAt: string | null
}

let holder: HostHolder = { userName: null, courseCompletedAt: null }

export const setHostHolder = (next: HostHolder) => {
  holder = { userName: next.userName, courseCompletedAt: next.courseCompletedAt }
  listeners.forEach((listener) => listener())
}

export const useHostHolder = () => useSyncExternalStore(subscribe, () => holder)
