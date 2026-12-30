import { lazy, Suspense } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { Luggage } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import type { Lesson } from './SuitcaseScene.tsx'

export type { Lesson }

// Loaded when the suitcase is first opened: the map does not wait for it.
const SuitcaseScene = lazy(() => import('./SuitcaseScene.tsx'))

interface SuitcaseProps {
  // What is packed, and how many stops of this map have a lesson to pack.
  lessons: Lesson[]
  total: number
  open: boolean
  onOpenChange: (open: boolean) => void
  className?: string
}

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
          <Suspense fallback={null}>
            <SuitcaseScene lessons={lessons} total={total} />
          </Suspense>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  </>
)
