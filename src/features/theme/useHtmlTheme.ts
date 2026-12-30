import { resolveImageUrl } from '../../domains/assets/index.ts'
import { htmlThemeCss } from './htmlTheme.ts'
import { useActiveTheme } from './store.ts'

export const useHtmlTheme = () =>
  htmlThemeCss(
    useActiveTheme(),
    (assetId) => new URL(resolveImageUrl(`/assets/${assetId}`), window.location.href).href
  )
