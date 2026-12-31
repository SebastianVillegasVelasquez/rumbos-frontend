import { createContext, useContext } from 'react'

// What the entries of a menu share: which one shows its panel in place of the list. The menu's
// owner holds it, so a menu and a panel can never be open one over the other.
export interface MenuApi {
  // The entry whose panel is on show; null for the list.
  panel: string | null
  openPanel: (id: string) => void
  back: () => void
  close: () => void
}

export const MenuContext = createContext<MenuApi>({
  panel: null,
  openPanel: () => undefined,
  back: () => undefined,
  close: () => undefined,
})

export const useMenu = () => useContext(MenuContext)
