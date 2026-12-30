import { TOUR_VERSION } from '../domain/tourModel.ts'

// Where "already seen" is remembered. When the host announced it remembers the tour (contract
// v5.14) the answer is the user's own, kept in Moodle: it follows them to another browser and
// is not inherited by another account in this one. Only without such a host (the app opened on
// its own, or an older plugin) the browser's storage stands in, as it always did.

const KEY = 'rumbos.tour.done'

export interface TourMemory {
  // The host remembers it for the user (capabilities.tour) and says which version they finished.
  hostRemembers: boolean
  hostDone: number
  storage: Pick<Storage, 'getItem' | 'setItem'> | null
}

const readLocal = (storage: TourMemory['storage']): number => {
  try {
    const value = Number(storage?.getItem(KEY))
    return Number.isSafeInteger(value) && value > 0 ? value : 0
  } catch {
    // Unknown: do not nag, the tour is a courtesy.
    return TOUR_VERSION
  }
}

export const doneVersion = (memory: TourMemory): number =>
  memory.hostRemembers ? memory.hostDone : readLocal(memory.storage)

// First time, or the tour changed since they finished it.
export const shouldShowTour = (memory: TourMemory): boolean => doneVersion(memory) < TOUR_VERSION

// Finished or skipped: say so where it is remembered. The host never answers, and a failure
// only means the tour is shown once more.
export const rememberTour = (memory: TourMemory, report: (version: number) => void): void => {
  if (memory.hostRemembers) {
    report(TOUR_VERSION)
    return
  }
  try {
    memory.storage?.setItem(KEY, String(TOUR_VERSION))
  } catch {
    // Not remembered; nothing else depends on it.
  }
}
