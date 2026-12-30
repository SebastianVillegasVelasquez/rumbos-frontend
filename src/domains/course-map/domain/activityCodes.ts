import type { Activity, ResolvedCourseMap } from '../../../shared/model/moodle.ts'

// The course team ends some activity names with its own code for module, episode and session, as
// in "Passports at the dock [M1E1S1]". It helps them in Moodle and in the editor, and says nothing
// to a student.
const CODE = /\s*\[M\d+E\d+S\d+\]\s*$/i

export const nameWithoutCode = (name: string): string => name.replace(CODE, '') || name

const clean = (activity: Activity): Activity => ({
  ...activity,
  name: nameWithoutCode(activity.name),
})

interface NamedActivities {
  activities: Activity[]
  resolved: ResolvedCourseMap | undefined
}

export const withoutCodes = ({ activities, resolved }: NamedActivities): NamedActivities => ({
  activities: activities.map(clean),
  resolved: resolved && {
    ...resolved,
    bubbles: resolved.bubbles.map((bubble) =>
      bubble.activity ? { ...bubble, activity: clean(bubble.activity) } : bubble
    ),
  },
})
