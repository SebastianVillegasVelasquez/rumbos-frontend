// The stops this browser entered and whose badge has not been celebrated yet, by course. It only
// says what to look at on the next visit: whether a badge was won is always the host's word.
const keyOf = (courseId: number) => `rumbos:awaiting-badges:${courseId}`

export const readAwaiting = (storage: Storage | null, courseId: number): number[] => {
  try {
    const value: unknown = JSON.parse(storage?.getItem(keyOf(courseId)) ?? '[]')
    return Array.isArray(value) ? value.filter((item) => Number.isSafeInteger(item)) : []
  } catch {
    return []
  }
}

export const writeAwaiting = (
  storage: Storage | null,
  courseId: number,
  cmids: readonly number[]
) => {
  try {
    if (cmids.length === 0) storage?.removeItem(keyOf(courseId))
    else storage?.setItem(keyOf(courseId), JSON.stringify(cmids))
  } catch {
    // Storage full or blocked: a late badge goes to the suitcase without its celebration.
  }
}
