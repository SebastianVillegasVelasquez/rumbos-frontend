import { useState } from 'react'
import { ChevronLeft, ChevronRight, Contrast } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { useDisplayPrefs } from '../application/displayPrefs.ts'
import { useHostFullscreen } from '../application/hostFullscreen.ts'
import type { AppMessage } from '../domain/protocol.ts'

const text = es.displayPrefs

// The letter with its sign, as the site's own bar writes it.
const Letter = ({ sign }: { sign: string }) => (
  <span aria-hidden className="text-base font-bold leading-none">
    A<sup className="text-xs">{sign}</sup>
  </span>
)

// The host keeps the site's bar over the fullscreen, so there is only one. With a plugin older than
// 0.9.16 fullscreen covers it, and the same three buttons show here. On a phone
// they fold into a handle at the edge (the styles hide it on larger screens), which the content
// leaves room for: the three buttons would cover its text. It looks like the site's bar on purpose
// (institutional, see .site-bar): the same tool must not change its face in fullscreen.
export const DisplayPrefsControls = ({ send }: { send: (message: AppMessage) => void }) => {
  const prefs = useDisplayPrefs()
  const fullscreen = useHostFullscreen()
  const [unfolded, setUnfolded] = useState(false)
  if (!prefs || !fullscreen) return null
  // Only marks that the edge is taken, for the styles that leave it free on a phone.
  if (prefs.hostBar) return <span hidden data-display-prefs />

  const buttons = [
    {
      action: 'contrast',
      label: text.contrast,
      icon: <Contrast size={20} aria-hidden />,
      pressed: prefs.contrast,
    },
    { action: 'font-down', label: text.smaller, icon: <Letter sign="-" /> },
    { action: 'font-up', label: text.larger, icon: <Letter sign="+" /> },
  ] as const

  const Handle = unfolded ? ChevronRight : ChevronLeft

  return (
    <div
      role="group"
      aria-label={text.group}
      data-display-prefs
      className="site-bar fixed right-0 top-1/2 z-50 flex -translate-y-1/2 items-stretch"
    >
      <button
        type="button"
        aria-label={text.group}
        aria-expanded={unfolded}
        onClick={() => setUnfolded(!unfolded)}
        className="inline-flex min-h-14 w-6 items-center justify-center sm:hidden"
      >
        <Handle size={18} strokeWidth={3} aria-hidden />
      </button>
      <div className={`flex-col gap-1 p-1 sm:flex ${unfolded ? 'flex' : 'hidden'}`}>
        {buttons.map(({ action, label, icon, ...rest }) => (
          <button
            key={action}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={'pressed' in rest ? rest.pressed : undefined}
            onClick={() => send({ type: 'rumbos:set-display-prefs', v: 1, action })}
            className="site-bar-button inline-flex size-11 items-center justify-center"
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  )
}
