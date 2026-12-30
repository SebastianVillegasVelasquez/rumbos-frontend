// Edición: the draft, editable. Vista previa (sin guardar): the draft shown as a
// student would see it. Guardado: the saved (published) version, exactly what
// students get.
export type ViewMode = 'edit' | 'preview' | 'published'

// A link with ?view=published opens the student experience directly. There is
// no authentication yet, so this stands in for the student entry point.
// ?view=3d is the same entry, opened on the 3D view.
export const initialViewMode = (): ViewMode => {
  const view = new URLSearchParams(window.location.search).get('view')
  return view === 'published' || view === '3d' ? 'published' : 'edit'
}

// An editor looking at the student view needs a way back to editing now that
// the header is gone. Never offered to students.
export type ExitPreview = { label: string; onExit: () => void } | null
