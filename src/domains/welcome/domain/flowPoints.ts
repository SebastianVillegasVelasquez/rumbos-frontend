// The points of a guided flow. They follow what is done, so they are the same after a reload:
// every step paid is worth the same, plus what was won playing inside a step.

export const STEP_POINTS = 25

export type Bonus = Readonly<Record<string, number>>

// `saved` is what this browser remembers of each step's bonus. It counts only for a paid step:
// on a shared computer, or after a reset, it is nobody's. `earned` is this visit's; a step played
// again pays only what goes over what it had already paid.
export const flowPoints = (paid: ReadonlySet<string>, saved: Bonus, earned: Bonus): number => {
  let points = paid.size * STEP_POINTS
  for (const key of new Set([...Object.keys(saved), ...Object.keys(earned)]))
    points += Math.max(paid.has(key) ? (saved[key] ?? 0) : 0, earned[key] ?? 0)
  return points
}

const STORAGE_KEY = 'rumbos:flow-bonus'

export const readBonus = (storage: Pick<Storage, 'getItem'> | null): Bonus => {
  try {
    const value: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}')
    if (typeof value !== 'object' || value === null) return {}
    return Object.fromEntries(
      Object.entries(value).filter(([, points]) => Number.isFinite(points) && points > 0)
    ) as Bonus
  } catch {
    return {}
  }
}

export const saveBonus = (
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  key: string,
  points: number
): void => {
  const saved = readBonus(storage)
  if (points <= (saved[key] ?? 0)) return
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ ...saved, [key]: points }))
  } catch {
    // Full or blocked: the bonus lasts for this visit.
  }
}
