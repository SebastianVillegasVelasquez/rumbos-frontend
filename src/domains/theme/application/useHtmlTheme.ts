import { resolveImageUrl } from '../../assets/index.ts'
import { htmlThemeCss } from '../domain/htmlTheme.ts'
import { useActiveTheme } from './store.ts'

export const useHtmlTheme = () =>
  htmlThemeCss(
    useActiveTheme(),
    (assetId) => new URL(resolveImageUrl(`/assets/${assetId}`), window.location.href).href
  )
