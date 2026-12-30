import { useRef, useState } from 'react'
import { Button } from '../../../../components/ui/Button.tsx'
import { themeEs } from '../../../../i18n/theme.es.ts'
import { ApiError } from '../../../../shared/api/client.ts'
import { useAssets, useCreateAsset } from '../../../assets/index.ts'
import type { LevelTheme, FontRef } from '../../../../shared/model/theme.ts'
import { ThemeFields, fieldLabel, selectClass } from './ThemeFields.tsx'

const FONT_LIST = { kind: 'font' as const, limit: 100 }

const encode = (ref: FontRef | null | undefined): string => {
  if (!ref) return ''
  return ref.kind === 'builtin' ? ref.id : `upload:${ref.regularAssetId}`
}

const decode = (value: string): FontRef | null => {
  if (value.startsWith('upload:'))
    return { kind: 'upload', regularAssetId: value.slice('upload:'.length) }
  return value === 'nunito-sans' || value === 'verdana' ? { kind: 'builtin', id: value } : null
}

const uploadError = (error: unknown): string => {
  const status = error instanceof ApiError ? error.status : 0
  if (status === 413) return themeEs.uploadErrors.size
  if (status === 422) return themeEs.uploadErrors.format
  return themeEs.uploadErrors.generic
}

export const ThemeTab = ({
  value,
  onChange,
}: {
  value: LevelTheme
  onChange: (theme: LevelTheme) => void
}) => {
  const uploaded = useAssets(FONT_LIST).data?.items ?? []
  const createAsset = useCreateAsset()
  const [licence, setLicence] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const setFont = (slot: 'heading' | 'body', ref: FontRef | null) => {
    const fonts = { ...value.fonts, [slot]: ref }
    onChange({ ...value, fonts: fonts.heading || fonts.body ? fonts : null })
  }

  const upload = (file: File | undefined) => {
    if (file) createAsset.mutate({ file, kind: 'font', rightsDeclared: licence })
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-soft">{themeEs.intro}</p>
      <ThemeFields value={value} onChange={onChange} />
      {(['heading', 'body'] as const).map((slot) => (
        <label key={slot} className="block space-y-1">
          <span className={fieldLabel}>
            {slot === 'heading' ? themeEs.headingFont : themeEs.bodyFont}
          </span>
          <select
            className={selectClass}
            value={encode(value.fonts?.[slot])}
            onChange={(e) => setFont(slot, decode(e.target.value))}
          >
            <option value="">{themeEs.fonts.default}</option>
            <option value="nunito-sans">{themeEs.fonts['nunito-sans']}</option>
            <option value="verdana">{themeEs.fonts.verdana}</option>
            {uploaded.map((font) => (
              <option key={font.id} value={`upload:${font.id}`}>
                {`${themeEs.uploaded}: ${font.title}`}
              </option>
            ))}
          </select>
        </label>
      ))}
      <fieldset className="space-y-2">
        <legend className={fieldLabel}>{themeEs.uploadTitle}</legend>
        <p className="text-xs font-bold text-sun-dark">{themeEs.licence}</p>
        <label className="flex min-h-[44px] items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            className="h-5 w-5 shrink-0 accent-primary"
            checked={licence}
            onChange={(e) => setLicence(e.target.checked)}
          />
          {themeEs.licenceCheck}
        </label>
        <input
          ref={fileRef}
          type="file"
          accept=".woff2,font/woff2"
          className="sr-only"
          tabIndex={-1}
          data-testid="theme-font-file"
          onChange={(e) => {
            upload(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!licence || createAsset.isPending}
          onClick={() => fileRef.current?.click()}
        >
          {createAsset.isPending ? themeEs.uploading : themeEs.upload}
        </Button>
        {createAsset.isError && (
          <p role="alert" className="text-sm font-semibold text-danger">
            {uploadError(createAsset.error)}
          </p>
        )}
      </fieldset>
    </div>
  )
}
