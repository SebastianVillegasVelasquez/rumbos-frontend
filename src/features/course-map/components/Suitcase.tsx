import { useState } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { Luggage, X } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { confettiRain } from '../../welcome/flow/game.ts'
import { SuitcaseArt } from './SuitcaseArt.tsx'

export interface Lesson {
  id: string
  name: string | null
  text: string
}

interface SuitcaseProps {
  // What is packed, and how many stops of this map have a lesson to pack.
  lessons: Lesson[]
  total: number
  open: boolean
  onOpenChange: (open: boolean) => void
  className?: string
}

const STARS = Array.from({ length: 30 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 23) % 60}%`,
  size: 5 + (i % 9),
  delay: `-${(i % 7) * 0.4}s`,
}))

// The student's suitcase: what each completed stop taught, as its author wrote it.
export const Suitcase = ({ lessons, total, open, onOpenChange, className = '' }: SuitcaseProps) => (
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
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Content
          aria-describedby={undefined}
          className="case-scene fixed inset-0 z-50 overflow-y-auto focus:outline-none"
        >
          <Scene lessons={lessons} total={total} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  </>
)

// Mounted with each opening, so the packing plays again.
const Scene = ({ lessons, total }: { lessons: Lesson[]; total: number }) => {
  const [shut, setShut] = useState(false)
  const full = total > 0 && lessons.length >= total
  const share = total > 0 ? (lessons.length / total) * 100 : 0
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
      {STARS.map((star, i) => (
        <i
          key={i}
          aria-hidden
          className="case-star"
          style={{
            left: star.left,
            top: star.top,
            width: star.size,
            height: star.size,
            animationDelay: star.delay,
          }}
        />
      ))}
      <header className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <RadixDialog.Title className="font-heading text-2xl font-extrabold">
            {es.suitcase.title}
          </RadixDialog.Title>
          <p className="text-sm opacity-85">{es.suitcase.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {total > 0 && (
            <div
              className="grid size-16 shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(#ffc425 ${share}%, #ffffff26 0)` }}
            >
              <b className="grid size-12 place-items-center rounded-full bg-ink">
                {lessons.length}/{total}
              </b>
            </div>
          )}
          <RadixDialog.Close
            aria-label={es.suitcase.close}
            className="inline-flex size-11 items-center justify-center rounded-md bg-surface text-ink"
          >
            <X size={20} strokeWidth={3} />
          </RadixDialog.Close>
        </div>
      </header>
      <div className="flex flex-1 flex-col justify-center">
        <button
          type="button"
          aria-pressed={shut}
          aria-label={es.suitcase.toggle}
          onClick={() => {
            if (!shut && full) confettiRain()
            setShut(!shut)
          }}
          className="relative mt-2 block w-full"
        >
          <SuitcaseArt packed={lessons.length} total={total} shut={shut} />
        </button>
        {full && (
          <p
            role="status"
            className="game-pop relative block text-center text-3xl font-extrabold text-accent"
          >
            {es.suitcase.ready}
          </p>
        )}
        {lessons.length === 0 ? (
          <p className="relative mt-3 text-center text-sm font-bold">{es.suitcase.empty}</p>
        ) : (
          <ul className="relative mt-3 space-y-2">
            {lessons.map((lesson, i) => (
              <li
                key={lesson.id}
                className="case-lesson rounded-2xl border border-white/30 bg-white/10 p-3"
                style={{ animationDelay: `${0.2 + i * 0.18}s` }}
              >
                {lesson.name && <p className="text-sm font-extrabold text-accent">{lesson.name}</p>}
                <p className="text-sm whitespace-pre-line">{lesson.text}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
