import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from '../../components/ui/Button.tsx'
import { es } from '../../i18n/es.ts'
import type { Level } from '../level/useLevel.ts'

// Previous and next level, in the editor's header.
export const LevelNav = ({
  prevLevel,
  nextLevel,
  openLevel,
}: Pick<Level, 'prevLevel' | 'nextLevel'> & { openLevel: (id: string) => void }) => (
  <div className="flex shrink-0 items-center max-[760px]:hidden">
    <IconButton
      aria-label={prevLevel ? `${es.levels.prevLevel}: ${prevLevel.title}` : es.levels.prevLevel}
      variant="ghost"
      disabled={!prevLevel}
      onClick={prevLevel ? () => openLevel(prevLevel.id) : undefined}
    >
      <ChevronLeft size={16} />
    </IconButton>
    <IconButton
      aria-label={nextLevel ? `${es.levels.nextLevel}: ${nextLevel.title}` : es.levels.nextLevel}
      variant="ghost"
      disabled={!nextLevel}
      onClick={nextLevel ? () => openLevel(nextLevel.id) : undefined}
    >
      <ChevronRight size={16} />
    </IconButton>
  </div>
)
