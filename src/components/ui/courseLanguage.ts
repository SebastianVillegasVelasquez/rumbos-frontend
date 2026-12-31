// The course teaches English inside a page in Spanish. Its texts come without their language, and
// a few are instructions in Spanish: those are told by their words.
const SPANISH =
  /[áéíóúñ¿¡]|\b(el|los|las|del|que|con|para|una|cada|escucha|elige|escribe|completa|empareja|lee|responde)\b/i
const ENGLISH =
  /\b(the|an|is|are|was|to|of|and|you|your|my|with|for|in|at|it|we|she|he|this|that|there|what|can)\b/i

export const courseLanguage = (text: string): 'en' | undefined =>
  SPANISH.test(text) && !ENGLISH.test(text) ? undefined : 'en'
