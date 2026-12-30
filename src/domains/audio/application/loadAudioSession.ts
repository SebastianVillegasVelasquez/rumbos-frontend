// The audio player loads when something is about to play, never with the page.
export const loadAudioSession = async () => (await import('./audioSession.ts')).audioSession
