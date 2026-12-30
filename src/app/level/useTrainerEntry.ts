import { TRAINER_BUTTON_ID } from '../../domains/hud/ui/index.ts'
import {
  entryMode,
  entryReason,
  entryState,
  noteIsPersistent,
  classifyFailure,
  useCatalog,
} from '../../domains/trainer/index.ts'
import { useEffect, useRef, useState } from 'react'
import { focusHudControl } from '../../shared/hud/ids.ts'
import { es } from '../../i18n/es.ts'
import type { ExitPreview } from '../shell/viewMode.ts'

// The practice trainer: its button shows only when the map has one, and its state
// comes from the catalog (loading, empty, failed, or ready). Until the welcome flow
// is finished it is disabled with the reason (a convention, never a lock); an editor
// looking at the student view is never held by the flow.
export const useTrainerEntry = ({
  trainerOn,
  immersive,
  exitPreview,
  welcomePending,
}: {
  trainerOn: boolean
  immersive: boolean
  exitPreview: ExitPreview
  welcomePending: boolean
}) => {
  const [trainerOpen, setTrainerOpen] = useState(false)
  const trainerCatalog = useCatalog(trainerOn && immersive)
  // An editor looking at the student view, by the app's own preview or by the server's
  // word (the catalog says `preview` for someone who can edit).
  const trainerViewerIsEditor = exitPreview !== null || trainerCatalog.data?.preview === true
  const trainerState = entryState({
    status: trainerCatalog.status,
    catalog: trainerCatalog.data,
    failure: trainerCatalog.isError ? classifyFailure(trainerCatalog.error) : undefined,
    welcomePending,
    isEditor: trainerViewerIsEditor,
  })
  const trainerReason = entryReason(trainerState)
  const closeTrainer = () => setTrainerOpen(false)
  // The HUD is inert while the stage is open: when it closes, the focus goes back to
  // the "Entrenar" button (after the HUD is live again).
  const trainerWasOpen = useRef(false)
  useEffect(() => {
    if (trainerOpen) {
      trainerWasOpen.current = true
      return
    }
    if (!trainerWasOpen.current) return
    trainerWasOpen.current = false
    focusHudControl(TRAINER_BUTTON_ID)
  }, [trainerOpen])
  const entry =
    trainerOn && trainerState.kind !== 'hidden'
      ? {
          onOpen: () => setTrainerOpen(true),
          mode: entryMode(trainerState),
          note: trainerReason ? es.hud.trainerNote[trainerReason] : null,
          persistentNote: noteIsPersistent(trainerState, trainerViewerIsEditor),
        }
      : null
  return { trainerOpen, closeTrainer, entry }
}

export type TrainerEntry = ReturnType<typeof useTrainerEntry>
