import { Input } from '../../../components/ui/Input.tsx'
import { themeEs } from '../../../i18n/theme.es.ts'
import { COMPONENT_COLORS, deriveTheme } from '../palette.ts'
import type { LevelTheme, ThemePreset } from '../types.ts'

export const fieldLabel = 'text-xs font-bold uppercase tracking-wide text-ink'
export const selectClass =
  'border-soft min-h-[44px] w-full rounded-md bg-surface px-3 text-sm font-semibold text-ink'

const swatch = 'h-11 w-11 shrink-0 rounded-md border-soft aria-pressed:border-strong'

// Preset, component color and brand name: what creating a level and editing it share.
export const ThemeFields = ({
  value,
  onChange,
}: {
  value: LevelTheme
  onChange: (theme: LevelTheme) => void
}) => {
  const color = value.componentColor?.toLowerCase() ?? null
  const warning = deriveTheme(value).warnings[0]
  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className={fieldLabel}>{themeEs.preset}</span>
        <select
          className={selectClass}
          value={value.preset}
          onChange={(e) => onChange({ ...value, preset: e.target.value as ThemePreset })}
        >
          <option value="rumbos">{themeEs.presets.rumbos}</option>
          <option value="fontur">{themeEs.presets.fontur}</option>
          <option value="academia">{themeEs.presets.academia}</option>
        </select>
      </label>
      <fieldset className="space-y-1.5">
        <legend className={fieldLabel}>{themeEs.componentColor}</legend>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="border-soft min-h-[44px] rounded-md bg-surface px-3 text-sm font-bold text-ink aria-pressed:border-strong"
            aria-pressed={color === null}
            onClick={() => onChange({ ...value, componentColor: null })}
          >
            {themeEs.presetColor}
          </button>
          {COMPONENT_COLORS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={swatch}
              style={{ backgroundColor: option.hex }}
              aria-label={themeEs.colors[option.id]}
              title={themeEs.colors[option.id]}
              aria-pressed={color === option.hex}
              onClick={() => onChange({ ...value, componentColor: option.hex })}
            />
          ))}
          <input
            type="color"
            className={`${swatch} cursor-pointer bg-surface p-1`}
            aria-label={themeEs.customColor}
            title={themeEs.customColor}
            value={color ?? '#000000'}
            onChange={(e) => onChange({ ...value, componentColor: e.target.value })}
          />
        </div>
        {warning && (
          <p role="status" className="text-xs font-bold text-sun-dark">
            {themeEs.lowContrast(warning.ratio, warning.used)}
          </p>
        )}
      </fieldset>
      <label className="block space-y-1">
        <span className={fieldLabel}>{themeEs.brandName}</span>
        <Input
          density="compact"
          type="text"
          maxLength={40}
          placeholder={themeEs.brandPlaceholder}
          value={value.brandName ?? ''}
          onChange={(e) => onChange({ ...value, brandName: e.target.value || null })}
        />
      </label>
    </div>
  )
}
