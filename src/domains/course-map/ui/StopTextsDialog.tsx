import { useId, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { es } from '../../../i18n/es.ts'
import type { RenderableBubble, StopCard } from '../../../shared/model/bubbles.ts'
import { BadgeArt } from '../../suitcase/ui/index.ts'
import type { StopBadge } from '../domain/badge.ts'

const text = es.stops.texts
const FIELD = 'border-soft w-full rounded-md bg-surface p-2 text-sm text-ink'

// Everything the author writes about a stop: its badge, what it teaches and what is read before
// entering. All optional; the name falls back to the activity's own.
export const StopTextsDialog = ({
  bubble,
  badge,
  activityName,
  onSave,
  onClose,
}: {
  bubble: RenderableBubble
  badge: StopBadge
  activityName: string
  onSave: (texts: { lessonText: string | null; stop: StopCard | null }) => void
  onClose: () => void
}) => {
  const id = useId()
  const [name, setName] = useState(bubble.stop?.badge ?? '')
  const [lesson, setLesson] = useState(bubble.lessonText ?? '')
  const [mission, setMission] = useState(bubble.stop?.mission ?? '')
  const [minutes, setMinutes] = useState(bubble.stop?.minutes?.toString() ?? '')
  const [tip, setTip] = useState(bubble.stop?.tip ?? '')

  const save = (event: FormEvent) => {
    event.preventDefault()
    const stop: StopCard = {
      badge: name.trim() || null,
      mission: mission.trim() || null,
      minutes: minutes ? Number(minutes) : null,
      tip: tip.trim() || null,
    }
    const written = Object.values(stop).some((value) => value !== null)
    onSave({ lessonText: lesson.trim() || null, stop: written ? stop : null })
    onClose()
  }
  const label = (key: string, title: string, hint?: string) => (
    <label htmlFor={`${id}-${key}`} className="block">
      <span className="text-sm font-bold text-ink">{title}</span>
      {hint && <span className="block text-xs text-ink-soft">{hint}</span>}
    </label>
  )
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={text.title}
      description={text.hint}
    >
      <form onSubmit={save} className="space-y-4">
        <div className="flex items-center gap-4">
          <BadgeArt badge={badge} className="w-24 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            {label('badge', text.badge, text.badgeHint)}
            <input
              id={`${id}-badge`}
              value={name}
              maxLength={60}
              placeholder={activityName}
              onChange={(event) => setName(event.target.value)}
              className={`${FIELD} min-h-[44px]`}
            />
          </div>
        </div>
        <div className="space-y-1">
          {label('lesson', text.know, text.knowHint)}
          <textarea
            id={`${id}-lesson`}
            value={lesson}
            maxLength={600}
            rows={2}
            onChange={(event) => setLesson(event.target.value)}
            className={FIELD}
          />
        </div>
        <div className="space-y-1">
          {label('mission', text.mission, text.missionHint)}
          <textarea
            id={`${id}-mission`}
            value={mission}
            maxLength={240}
            rows={2}
            onChange={(event) => setMission(event.target.value)}
            className={FIELD}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-end">
          <div className="space-y-1">
            {label('minutes', text.minutes)}
            <input
              id={`${id}-minutes`}
              type="number"
              inputMode="numeric"
              min={1}
              max={600}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              className={`${FIELD} min-h-[44px]`}
            />
          </div>
          <div className="space-y-1">
            {label('tip', text.tip, text.tipHint)}
            <input
              id={`${id}-tip`}
              value={tip}
              maxLength={140}
              onChange={(event) => setTip(event.target.value)}
              className={`${FIELD} min-h-[44px]`}
            />
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="surface" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit">{text.save}</Button>
        </div>
      </form>
    </Dialog>
  )
}
