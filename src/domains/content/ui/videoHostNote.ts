import { es } from '../../../i18n/es.ts'
import type { VideoProvider } from '../../../shared/model/content.ts'

const text = es.welcome

// The low-emphasis footnote. It is plain text next to a video, never part of a
// button. A dictionary that returns an empty string hides it.
export const videoHostNote = (
  provider: VideoProvider,
  format: (provider: string) => string = text.videoHost
): string => format(text.providers[provider]).trim()
