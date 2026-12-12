export const themeEs = {
  tab: 'Tema',
  intro: 'La identidad de este nivel. Se ve al instante; los estudiantes la reciben al publicar.',
  preset: 'Estilo base',
  presets: {
    rumbos: 'Rumbos (original)',
    fontur: 'Institucional Fontur · Región de los Encuentros',
    academia: 'Academia de Turismo · igual que la plataforma',
  },
  componentColor: 'Color del componente',
  presetColor: 'El del estilo',
  customColor: 'Otro color',
  colors: {
    'dorado-solar': 'Dorado solar',
  },
  brandName: 'Nombre que ven los estudiantes',
  brandPlaceholder: 'Rumbos',
  lowContrast: (ratio: number, used: string) =>
    `Este color tiene poco contraste sobre el fondo (${ratio}:1, se necesita 3:1). Los textos sobre él van oscuros y las líneas y barras usan un tono más oscuro (${used}).`,
  headingFont: 'Tipografía de títulos',
  bodyFont: 'Tipografía de texto',
  fonts: {
    default: 'La del estilo (Rumbos)',
    'nunito-sans': 'Nunito Sans',
    verdana: 'Verdana',
  },
  uploaded: 'Subida',
  uploadTitle: 'Subir una fuente (WOFF2, máx. 300 KB)',
  licence: 'Asegúrate de tener licencia de uso web para esta fuente.',
  licenceCheck: 'Declaro que tengo licencia de uso web para esta fuente.',
  upload: 'Elegir archivo',
  uploading: 'Subiendo…',
  uploadErrors: {
    format: 'El archivo no es una fuente WOFF2 válida.',
    size: 'La fuente supera los 300 KB.',
    licence: 'Marca la declaración de licencia antes de subir.',
    generic: 'No se pudo subir la fuente. Inténtalo de nuevo.',
  },
}
