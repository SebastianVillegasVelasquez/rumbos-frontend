import { courseLanguage } from './courseLanguage.ts'

// A text of the course, read by a screen reader with the voice of its language. Only around what
// is read: a field inside would have its spelling checked in English and help with the answer.
export const CourseText = ({ children }: { children: string }) => (
  <span lang={courseLanguage(children)}>{children}</span>
)
