import type { AssessmentResult } from './types.ts'

type Section = AssessmentResult['by_section'][number]

// What a section still has to give to the total: its weight times what is missing in it.
const missing = ({ percent, weight }: Section) => weight * (100 - Number(percent))

// The sections worth going back to, the one with most points to win first. A full section is
// never one of them; ties keep the order of the exam.
export const sectionsToReview = (sections: readonly Section[], count: number): string[] =>
  sections
    .filter((section) => missing(section) > 0)
    .sort((a, b) => missing(b) - missing(a))
    .slice(0, count)
    .map((section) => section.key)
