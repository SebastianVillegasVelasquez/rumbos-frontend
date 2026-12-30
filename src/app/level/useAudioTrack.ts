import { resolveCoverUrl, resolveImageUrl } from '../../domains/assets/index.ts'
import type { AudioTrack } from '../../domains/audio/index.ts'
import { useMemo } from 'react'
import type { Level } from './useLevel.ts'

// The level's background music, if any. Memoized by what defines the track so
// the same track stays one track across re-renders and levels.
export const useAudioTrack = (
  audio: NonNullable<Level['renderable']>['audio'] | null,
  // Editors and the preview are told when the music file is missing; students
  // never are (their control just does not appear).
  audioDiagnostics: boolean
) => {
  const audioMissing = audio?.info.available === false
  return useMemo<AudioTrack | null>(
    () =>
      audio && (!audioMissing || audioDiagnostics)
        ? {
            assetId: audio.settings.assetId,
            url: resolveImageUrl(`/assets/${audio.settings.assetId}`),
            loop: audio.settings.loop,
            volume: audio.settings.volume,
            startAfterInteraction: audio.settings.startAfterInteraction,
            title: audio.info.title,
            credit: audio.info.credit,
            license: audio.info.license?.trim() || null,
            coverUrl: audio.info.coverUrl ? resolveCoverUrl(audio.info.coverUrl) : null,
            unavailable: audioMissing,
          }
        : null,
    // The track is defined by these values, not by the object that carries them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      audio?.settings.assetId,
      audio?.settings.loop,
      audio?.settings.volume,
      audio?.settings.startAfterInteraction,
      audio?.info.title,
      audio?.info.credit,
      audio?.info.license,
      audio?.info.coverUrl,
      audioMissing,
      audioDiagnostics,
    ]
  )
}
