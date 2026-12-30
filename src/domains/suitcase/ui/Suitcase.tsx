import { Luggage } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import type { Keepsake } from '../domain/keepsake.ts'
import { SuitcaseDialog } from './SuitcaseDialog.tsx'

interface SuitcaseProps {
  // What the stops of this map teach: kept once the stop is complete.
  lessons: Keepsake[]
  open: boolean
  onOpenChange: (open: boolean) => void
  className?: string
}

// The map's suitcase: what each completed stop taught, as its author wrote it.
export const Suitcase = ({ lessons, open, onOpenChange, className = '' }: SuitcaseProps) => {
  const packed = lessons.filter((lesson) => lesson.kept).length
  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-label={es.suitcase.open(packed)}
        className={`border-strong absolute left-[max(0.5rem,env(safe-area-inset-left))] z-10 inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-md bg-surface px-3 text-sm font-bold text-ink shadow-md ${className}`}
      >
        <Luggage size={22} strokeWidth={2.5} aria-hidden />
        <span aria-hidden>{packed}</span>
      </button>
      <SuitcaseDialog
        open={open}
        onOpenChange={onOpenChange}
        title={es.suitcase.title}
        subtitle={es.suitcase.subtitle}
        empty={es.suitcase.empty}
        items={lessons}
      />
    </>
  )
}
