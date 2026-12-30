import { useId, useState } from 'react'
import { Eye } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { Input } from '../../../../components/ui/Input.tsx'
import { esFarewell } from '../../../../i18n/farewell.es.ts'
import type { TrainerLevel } from '../../../../shared/model/assessments.ts'
import type { MapSettings } from '../../../../shared/model/maps.ts'
import { WELCOME_LIMITS, type ClosingFarewell } from '../../../../shared/model/welcome.ts'
import { farewellLevel, LEVELS, nextLevelOf } from '../../domain/farewell.ts'
import { resolveWelcome } from '../../domain/welcome.ts'
import { LazyFarewell } from '../flow/LazyFarewell.tsx'

const words = esFarewell.editor
const labelClass = 'text-xs font-bold uppercase tracking-wide text-ink-soft'
const hintClass = 'text-xs font-semibold text-ink-soft'
const boxClass =
  'border-soft w-full rounded-md bg-surface px-3 py-2 text-sm font-semibold text-ink min-h-[44px]'

// The largest course id Moodle can hand out.
const MAX_COURSE_ID = 2 ** 31 - 1

// The last screen of the closing: the level it ends, its words and the course that follows.
export const FarewellEditor = ({
  settings,
  onChange,
  courseName,
}: {
  settings: MapSettings
  onChange: (settings: MapSettings) => void
  courseName: string
}) => {
  const id = useId()
  const [previewing, setPreviewing] = useState(false)
  const farewell = settings.closing?.farewell ?? {}
  const patch = (change: Partial<ClosingFarewell>) =>
    onChange({
      ...settings,
      closing: { ...resolveWelcome(settings.closing), farewell: { ...farewell, ...change } },
    })
  const level = farewellLevel(settings)
  const mapLevel = farewellLevel({ ...settings, closing: null })
  const defaults = level ? esFarewell.passed[level] : null
  // What is typed stays on screen while it is not a number; only a number is kept.
  const saved = farewell.nextCourseId?.toString() ?? ''
  const [draft, setDraft] = useState<string | null>(null)
  const wrong = draft !== null
  const typeCourse = (value: string) => {
    const text = value.trim()
    const course = Number(text)
    const valid = text === '' || (/^\d+$/.test(text) && course > 0 && course <= MAX_COURSE_ID)
    setDraft(valid ? null : value)
    if (valid) patch({ nextCourseId: text === '' ? null : course })
  }
  return (
    <section aria-labelledby={`${id}-title`} className="border-soft space-y-3 rounded-md p-3">
      <div>
        <h4 id={`${id}-title`} className="font-heading text-sm font-extrabold text-ink">
          {words.title}
        </h4>
        <p className={hintClass}>{words.intro}</p>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-level`} className={labelClass}>
          {words.level}
        </label>
        <select
          id={`${id}-level`}
          className={boxClass}
          value={farewell.level ?? ''}
          onChange={(event) =>
            patch({ level: (event.target.value || null) as TrainerLevel | null })
          }
        >
          <option value="">{words.fromMap(mapLevel)}</option>
          {LEVELS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        {level === null && <p className={hintClass}>{words.noLevel}</p>}
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-heading`} className={labelClass}>
          {words.titleField}
        </label>
        <Input
          id={`${id}-heading`}
          density="compact"
          maxLength={WELCOME_LIMITS.titleMax}
          placeholder={defaults?.title}
          value={farewell.title ?? ''}
          onChange={(event) => patch({ title: event.target.value || null })}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-message`} className={labelClass}>
          {words.message}
        </label>
        <textarea
          id={`${id}-message`}
          className={`${boxClass} min-h-[88px]`}
          maxLength={WELCOME_LIMITS.messageMax}
          placeholder={defaults?.message}
          value={farewell.message ?? ''}
          onChange={(event) => patch({ message: event.target.value || null })}
        />
        <p className={hintClass}>{words.defaultsHint}</p>
      </div>
      {/* The last level leads nowhere. */}
      {level !== null && nextLevelOf(level) !== null && (
        <div className="space-y-1">
          <label htmlFor={`${id}-course`} className={labelClass}>
            {words.nextCourse}
          </label>
          <Input
            id={`${id}-course`}
            density="compact"
            inputMode="numeric"
            maxLength={10}
            aria-invalid={wrong}
            aria-describedby={`${id}-course-hint`}
            value={draft ?? saved}
            onChange={(event) => typeCourse(event.target.value)}
          />
          {wrong && (
            <p role="alert" className="text-xs font-bold text-danger">
              {words.nextCourseError}
            </p>
          )}
          <p id={`${id}-course-hint`} className={hintClass}>
            {words.nextCourseHint}
          </p>
        </div>
      )}
      <Button
        size="sm"
        variant="secondary"
        disabled={level === null}
        onClick={() => setPreviewing(true)}
      >
        <Eye size={16} strokeWidth={2.5} aria-hidden />
        {words.preview}
      </Button>
      {previewing && (
        <div className="fixed inset-0 z-[60]">
          <LazyFarewell
            settings={settings}
            mood="passed"
            courseName={courseName}
            onClose={() => setPreviewing(false)}
            sample
          />
        </div>
      )}
    </section>
  )
}
