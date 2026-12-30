import { useEffect, useState } from 'react'
import { useEmbed, useHostNextLevel, useHostNextLevelAvailable } from '../../embed/index.ts'

export interface NextLevel {
  // The student can enter it now.
  available: boolean
  // The course's name, when Moodle gave one.
  name: string
  // The student asked to go and the host has not answered.
  going: boolean
  // They asked and could not enter after all.
  failed: boolean
  go: () => void
}

// The course of the next level (contract v5.18): the host says whether this student can enter it
// and goes there itself. Null while it has not said, or when it cannot (an older plugin).
export const useNextLevel = (courseId: number | null, wanted: boolean): NextLevel | null => {
  const embed = useEmbed()
  const supported = useHostNextLevelAvailable()
  const answer = useHostNextLevel(courseId)
  // The answer that was on screen when the student pressed: another one means it did not open.
  const [asked, setAsked] = useState<typeof answer>(null)
  const request = embed?.requestNextLevel
  useEffect(() => {
    if (wanted && supported) request?.(courseId)
  }, [wanted, supported, request, courseId])
  if (!wanted || !supported || !embed || !answer) return null
  return {
    ...answer,
    going: asked === answer,
    failed: asked !== null && asked !== answer && !answer.available,
    go: () => {
      setAsked(answer)
      embed.openNextLevel(courseId)
    },
  }
}
