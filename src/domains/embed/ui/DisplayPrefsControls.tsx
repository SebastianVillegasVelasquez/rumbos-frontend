import { useState } from 'react'
import { AArrowDown, AArrowUp, ChevronLeft, ChevronRight, Contrast } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { useDisplayPrefs } from '../application/displayPrefs.ts'
import { useHostFullscreen } from '../application/hostFullscreen.ts'
import type { AppMessage } from '../domain/protocol.ts'

const text = es.displayPrefs

// Fullscreen covers the host's accessibility menu, so the same three buttons show here. On a phone
// they fold into a handle at the edge (the styles hide it on larger screens), which the content
// leaves room for: the three buttons would cover its text.
export const DisplayPrefsControls = ({ send }: { send: (message: AppMessage) => void }) => {
  const prefs = useDisplayPrefs()
  const fullscreen = useHostFullscreen()
  const [unfolded, setUnfolded] = useState(false)
  if (!prefs || !fullscreen) return null

  const buttons = [
    { action: 'contrast', label: text.contrast, Icon: Contrast, pressed: prefs.contrast },
    { action: 'font-down', label: text.smaller, Icon: AArrowDown },
    { action: 'font-up', label: text.larger, Icon: AArrowUp },
  ] as const

  const Handle = unfolded ? ChevronRight : ChevronLeft

  return (
    <div
      role="group"
      aria-label={text.group}
      data-display-prefs
      className="border-strong fixed right-0 top-1/2 z-50 flex -translate-y-1/2 items-stretch rounded-l-md bg-surface shadow-md"
    >
      <button
        type="button"
        aria-label={text.group}
        aria-expanded={unfolded}
        onClick={() => setUnfolded(!unfolded)}
        className="inline-flex min-h-14 w-6 items-center justify-center text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] sm:hidden"
      >
        <Handle size={18} strokeWidth={3} aria-hidden />
      </button>
      <div className={`flex-col sm:flex ${unfolded ? 'flex' : 'hidden'}`}>
        {buttons.map(({ action, label, Icon, ...rest }) => (
          <button
            key={action}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={'pressed' in rest ? rest.pressed : undefined}
            onClick={() => send({ type: 'rumbos:set-display-prefs', v: 1, action })}
            className="inline-flex size-11 items-center justify-center text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
          >
            <Icon size={20} aria-hidden />
          </button>
        ))}
      </div>
    </div>
  )
}
