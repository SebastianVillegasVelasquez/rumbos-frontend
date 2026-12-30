import { useMemo, useState } from 'react'
import type { MenuApi } from '../../../components/ui/menuContext.ts'

export type HudGroup = 'menu' | 'tools'

export interface HudSurface extends MenuApi {
  // The group that is unfolded, if any.
  group: HudGroup | null
  toggle: (group: HudGroup) => void
}

interface Open {
  group: HudGroup
  panel: string | null
}

// What is open over the map: one value for both groups and their panels, so opening something
// always replaces what was there. Misiones is a panel of its own that is also remembered between
// visits; it steps aside when a group opens.
export const useHudSurface = (questsOpen: boolean, onToggleQuests: () => void): HudSurface => {
  const [open, setOpen] = useState<Open | null>(null)
  return useMemo(
    () => ({
      group: open?.group ?? null,
      panel: open?.panel ?? null,
      toggle: (group) => {
        const next = open?.group === group ? null : { group, panel: null }
        if (next && questsOpen) onToggleQuests()
        setOpen(next)
      },
      openPanel: (panel) => setOpen((current) => current && { ...current, panel }),
      back: () => setOpen((current) => current && { ...current, panel: null }),
      close: () => setOpen(null),
    }),
    [open, questsOpen, onToggleQuests]
  )
}
