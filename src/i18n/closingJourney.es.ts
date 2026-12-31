// The words of the closing road. Apart from es.ts: only the flow player, which
// loads on demand, needs them.
export const esJourney = {
  chip: 'Cierre · Tus recuerdos',
  start: 'SALIDA',
  collect: 'Recoger recuerdos',
  stop: (n: number, total: number) => `PARADA ${n} DE ${total}`,
  keepsake: (n: number, total: number) => `RECUERDO ${n} DE ${total}`,
  bag: (n: number, total: number) => `Abrir mi maleta (${n} de ${total})`,
  bagTitle: 'Mi maleta',
  bagEmpty: 'Aún está vacía.',
  reviewTitle: 'Tu maleta, antes de llegar',
  reviewCount: (n: number, total: number) =>
    n === 1 ? `Reuniste 1 recuerdo de ${total}.` : `Reuniste ${n} recuerdos de ${total}.`,
  reviewFinish: 'Llegar a la meta',
  reviewBack: 'Seguir mirando',
  save: 'Guardar en mi maleta',
  tap: 'Toca para ver',
  close: 'Cerrar',
  // A keepsake opened from the suitcase.
  popup: {
    close: 'Cerrar',
    kinds: {
      welcome: 'Recuerdo',
      video: 'Video',
      pdf: 'Documento',
      html: 'Recuerdo',
      certificate: 'Certificado',
      activity: 'Actividad',
      exam: 'Evaluación final',
      stamp: 'Sello del pasaporte',
      quiz: 'Cuestionario',
    },
    score: (percent: string) => `${Number(percent)} %`,
    examPassed: '¡Aprobaste! Este logro ya viaja contigo.',
    // `strict`: the mark itself does not pass, it has to be exceeded.
    threshold: (percent: number, strict: boolean) =>
      strict ? `Se aprueba con más de ${percent} %.` : `Se aprueba con ${percent} %.`,
    quizDone: 'Completaste este reto del viaje.',
  },
  about: {
    video: 'Un video para llevarte de este viaje.',
    pdf: 'Tu documento, para volver cuando quieras.',
    html: 'Algo más para el camino.',
    certificate: 'Tu logro, con tu nombre.',
    activity: 'Una actividad antes de seguir.',
    exam: 'El último reto del viaje.',
    stamp: 'El sello de tu pasaporte.',
    quiz: 'Un reto corto antes de seguir.',
  },
  open: {
    video: 'Ver el video',
    pdf: 'Abrir el documento',
    html: 'Abrir',
    certificate: 'Ver mi certificado',
    activity: 'Abrir la actividad',
    exam: 'Ir a la evaluación',
    stamp: 'Sellar mi pasaporte',
    quiz: 'Jugar',
  },
}
