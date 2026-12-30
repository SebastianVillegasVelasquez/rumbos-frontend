import type { TrainerLevel } from '../shared/model/assessments.ts'

// The last screen of the closing, per level. Apart from es.ts: only that screen, which loads on
// demand, and its editor need them.
export const esFarewell = {
  dialog: 'Fin del nivel',
  passedKicker: (level: TrainerLevel) => `Nivel ${level} completado`,
  retryKicker: (level: TrainerLevel) => `Nivel ${level} en camino`,
  road: 'Tu camino por los niveles',
  stops: {
    done: 'completado',
    current: 'en camino',
    next: 'tu próximo destino',
    ahead: 'más adelante',
  },
  destination: 'Tu próximo destino',
  go: (level: TrainerLevel) => `Ir al nivel ${level}`,
  going: 'Abriendo…',
  unavailable: 'Ese nivel no se pudo abrir todavía. Inténtalo más tarde.',
  toMap: 'Volver al mapa',
  passed: {
    A1: {
      title: '¡Completaste el nivel A1!',
      message:
        'Ya puedes saludar, presentarte y hablar de tu día en inglés. Diste el primer paso, que es el más valiente. En A2 vas a contar historias y a moverte con más soltura.',
    },
    A2: {
      title: '¡Completaste el nivel A2!',
      message:
        'Ya te haces entender en situaciones de todos los días. En B1 vas a opinar, a contar tus planes y a resolver imprevistos en inglés. ¡Sigue a toda vela!',
    },
    B1: {
      title: '¡Completaste el nivel B1!',
      message:
        'Ya te defiendes en inglés donde vayas. Solo queda una subida: en B2 vas a conversar con fluidez y a defender tus ideas. La cima está a la vista.',
    },
    B2: {
      title: '¡Completaste los 4 niveles!',
      message:
        'A1, A2, B1 y B2: recorriste el camino completo. Empezaste con un saludo y hoy conversas con fluidez en inglés. Este logro es tuyo. ¡El mundo te espera!',
    },
  } satisfies Record<TrainerLevel, { title: string; message: string }>,
  retry: {
    title: '¡Estás muy cerca!',
    message:
      'Esta vez no alcanzaste el puntaje, pero todo lo que aprendiste sigue contigo. Repasa las paradas que más te costaron y vuelve a intentar la evaluación final.',
  },
  editor: {
    title: 'Mensaje final',
    intro:
      'La última pantalla del cierre: felicita a quien aprobó y lo anima a seguir con el próximo nivel. Quien no aprobó ve un mensaje para volver a intentarlo.',
    level: 'Nivel que termina',
    fromMap: (level: TrainerLevel | null) =>
      level ? `El del mapa (${level})` : 'El del mapa (ninguno)',
    noLevel:
      'Este mapa no tiene nivel, así que no se mostrará el mensaje. Elige uno para activarlo.',
    titleField: 'Título',
    message: 'Mensaje',
    defaultsHint: 'Si los dejas vacíos se usa el texto propio del nivel. Puedes escribir {curso}.',
    nextCourse: 'Curso del siguiente nivel (id de Moodle)',
    nextCourseHint:
      'El número que aparece al final de la dirección del curso: course/view.php?id=12. Vacío: se usa la cadena de niveles del plugin. El botón solo aparece si el estudiante puede entrar a ese curso.',
    nextCourseError: 'Escribe solo el número del curso.',
    preview: 'Ver el mensaje final',
  },
}
