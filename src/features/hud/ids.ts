// The two buttons that unfold the HUD (top left: the menu; bottom right: the map tools).
export const HUD_MENU_BUTTON_ID = 'hud-menu-button'
export const HUD_TOOLS_BUTTON_ID = 'hud-tools-button'

// Hands the focus back to a HUD control. The controls live inside folded groups, where
// they cannot take focus, so the first one that can wins and the menu button is the
// last resort.
export const focusHudControl = (...ids: string[]) => {
  for (const id of [...ids, HUD_MENU_BUTTON_ID]) {
    const element = document.getElementById(id)
    element?.focus()
    if (element && document.activeElement === element) return
  }
}
