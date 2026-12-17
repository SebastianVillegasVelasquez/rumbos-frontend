import type { MapWelcome, WelcomeStep } from './types.ts'

// Mock mode only (VITE_MOCK_DEMO_FLOW=true): a welcome shaped like a real
// language course, to see the flow designs without a backend.
const step = <T extends Omit<WelcomeStep, 'mandatory' | 'revision'>>(value: T) => ({
  ...value,
  mandatory: true,
  revision: 1,
})

export const DEMO_WELCOME: MapWelcome = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps: [
    step({
      key: 'demostep01',
      type: 'route' as const,
      title: 'Antes de empezar',
      intro:
        'Aprender un idioma es un proceso progresivo. Aquí no te clasificamos: identificamos tu punto de partida para ubicarte en el nivel más apto para ti.',
      stops: [
        {
          title: 'Empiezas por Inglés A1',
          text: 'A1 es la entrada a la ruta de inglés. Desde aquí medimos tu nivel real, sin suponer nada. No necesitas saber inglés para empezar.',
        },
        {
          title: 'Presenta tu prueba diagnóstica (check-in)',
          text: 'Es la primera actividad. Responde con calma: no te califica como persona, solo identifica tu nivel.',
        },
        { title: 'Recorre tu mapa', text: 'Al completar una parada se abre la siguiente.' },
        { title: 'Llena tu maleta', text: 'Cada parada completada guarda una lección.' },
      ],
    }),
    step({
      key: 'demostep02',
      type: 'video' as const,
      title: 'Video de bienvenida',
      video: { provider: 'vimeo' as const, videoId: '76979871' },
      allowFallback: true,
      words: [
        { text: 'Welcome', atSeconds: 5 },
        { text: 'Passport', atSeconds: 20 },
        { text: 'Enjoy!', atSeconds: 40 },
      ],
      question: {
        prompt: '¿Qué te gustaría hacer en inglés?',
        choices: ['Atender turistas', 'Guiar recorridos', 'Trabajar en hoteles'],
      },
    }),
    step({
      key: 'demostep03',
      type: 'assessment' as const,
      title: 'Evaluación de entrada',
      purpose: 'check_in' as const,
    }),
  ] as WelcomeStep[],
}
