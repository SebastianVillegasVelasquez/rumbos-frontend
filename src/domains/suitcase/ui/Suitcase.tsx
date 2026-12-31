import { Luggage } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { Keepsake } from '../domain/keepsake.ts'
import { SuitcaseDialog } from './SuitcaseDialog.tsx'

// The badge flies here.
export const MAP_SUITCASE_ID = 'map-suitcase'

interface SuitcaseProps {
  // The badges of this map's stops: kept once the stop is complete.
  badges: Keepsake[]
  open: boolean
  onOpenChange: (open: boolean) => void
  // The other things to take home, once there are any: those of the closing.
  onOpenKeepsakes?: () => void
  className?: string
}

// The map's suitcase: a badge for each completed stop, and what it taught.
export const Suitcase = ({
  badges,
  open,
  onOpenChange,
  onOpenKeepsakes,
  className = '',
}: SuitcaseProps) => {
  const packed = badges.filter((badge) => badge.kept).length
  return (
    <>
      <button
        type="button"
        id={MAP_SUITCASE_ID}
        onClick={() => onOpenChange(true)}
        aria-label={es.suitcase.open(packed, badges.length)}
        className={`border-strong absolute left-[max(0.5rem,env(safe-area-inset-left))] z-10 inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-md bg-surface px-3 text-sm font-bold text-ink shadow-md ${className}`}
      >
        <Luggage size={22} strokeWidth={2.5} aria-hidden />
        <span aria-hidden>
          {packed}/{badges.length}
        </span>
      </button>
      <SuitcaseDialog
        open={open}
        onOpenChange={onOpenChange}
        title={es.suitcase.title}
        subtitle={es.suitcase.subtitle}
        empty={es.suitcase.empty}
        items={badges}
        actions={
          onOpenKeepsakes && (
            <Button
              variant="secondary"
              onClick={() => {
                onOpenChange(false)
                onOpenKeepsakes()
              }}
            >
              {es.suitcase.keepsakes}
            </Button>
          )
        }
      />
    </>
  )
}
