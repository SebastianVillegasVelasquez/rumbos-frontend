import { Leaf, Settings } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { MenuPanel } from '../../../components/ui/MenuItem.tsx'
import { useDataSaver } from '../../../fx/dataSaverStore.ts'
import { setMotionPaused, useMotionPaused } from '../../../fx/motion.ts'
import { es } from '../../../i18n/es.ts'

// The student's settings: the data saver and the pause of the animations. When the saver is on, the entry carries a leaf
// badge (a shape, not only a color) and says so in its name.
export const SettingsPanel = ({ onShowWelcome }: { onShowWelcome: (() => void) | null }) => {
  const saver = useDataSaver()
  const paused = useMotionPaused()
  return (
    <MenuPanel
      id="settings"
      title={es.settings.title}
      label={es.settings.title}
      hint={saver.active ? es.settings.openActive : es.hud.cards.settings}
      icon={
        <>
          <Settings size={22} strokeWidth={2.25} aria-hidden />
          {saver.active && (
            <span
              aria-hidden
              className="border-hair absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-pill bg-leaf-tint text-leaf-dark"
            >
              <Leaf size={12} strokeWidth={2.5} />
            </span>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-base font-bold text-ink">
          <input
            type="checkbox"
            role="switch"
            className="mt-0.5 h-6 w-6 shrink-0 accent-primary"
            checked={saver.active}
            onChange={(event) => saver.setSetting(event.target.checked ? 'on' : 'off')}
          />
          <span>
            {es.settings.dataSaver}
            <span className="block text-sm font-semibold text-ink-soft">
              {es.settings.dataSaverHint}
            </span>
          </span>
        </label>
        {saver.setting === 'auto' && saver.detected && (
          <p className="text-sm font-semibold text-ink-soft">{es.settings.dataSaverAuto}</p>
        )}
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-base font-bold text-ink">
          <input
            type="checkbox"
            role="switch"
            className="mt-0.5 h-6 w-6 shrink-0 accent-primary"
            checked={paused}
            onChange={(event) => setMotionPaused(event.target.checked)}
          />
          <span>
            {es.settings.pauseMotion}
            <span className="block text-sm font-semibold text-ink-soft">
              {es.settings.pauseMotionHint}
            </span>
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          {onShowWelcome && (
            <Button variant="surface" dense size="sm" onClick={onShowWelcome}>
              {es.settings.showWelcome}
            </Button>
          )}
          {saver.setting !== 'auto' && (
            <Button variant="surface" dense size="sm" onClick={() => saver.setSetting('auto')}>
              {es.settings.backToAuto}
            </Button>
          )}
        </div>
      </div>
    </MenuPanel>
  )
}
