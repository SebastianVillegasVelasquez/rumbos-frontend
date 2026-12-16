import { Luggage } from 'lucide-react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { es } from '../../../i18n/es.ts'

export interface Lesson {
  id: string
  name: string | null
  text: string
}

interface SuitcaseProps {
  lessons: Lesson[]
  open: boolean
  onOpenChange: (open: boolean) => void
  className?: string
}

// The student's suitcase: what each completed stop taught, as its author wrote it.
export const Suitcase = ({ lessons, open, onOpenChange, className = '' }: SuitcaseProps) => (
  <>
    <button
      type="button"
      onClick={() => onOpenChange(true)}
      aria-label={es.suitcase.open(lessons.length)}
      className={`border-strong absolute left-[max(0.5rem,env(safe-area-inset-left))] z-10 inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-md bg-surface px-3 text-sm font-bold text-ink shadow-md ${className}`}
    >
      <Luggage size={22} strokeWidth={2.5} aria-hidden />
      <span aria-hidden>{lessons.length}</span>
    </button>
    <Dialog open={open} onOpenChange={onOpenChange} title={es.suitcase.title}>
      {lessons.length === 0 ? (
        <p className="text-sm text-ink-soft">{es.suitcase.empty}</p>
      ) : (
        <ul className="space-y-2">
          {lessons.map((lesson) => (
            <li key={lesson.id} className="border-soft rounded-md bg-surface-muted p-3">
              {lesson.name && <p className="text-sm font-bold text-ink">{lesson.name}</p>}
              <p className="whitespace-pre-line text-sm text-ink">{lesson.text}</p>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  </>
)
