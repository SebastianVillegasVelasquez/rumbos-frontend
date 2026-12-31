import { expect, test, type Page } from '@playwright/test'
import { app, menuButton, setFrameSize, toolsButton } from './support.ts'

// The student HUD: one button per corner that unfolds a short list of names. An entry with a
// panel shows it in the place of the list: two layers are never open at once. Open and close with the button, Escape or a press outside; reachable with the
// keyboard; and the map keeps working with a group open.

const ready = async (page: Page, size: [number, number]) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  await setFrameSize(page, ...size)
  // The demo map opens an info bubble on the first visit, then a guide: close both.
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await app(page).getByRole('button', { name: 'Omitir' }).click()
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
  await expect(menuButton(page)).toBeVisible()
}

const sizes: Array<[string, [number, number]]> = [
  ['desktop', [1280, 720]],
  ['mobile', [390, 844]],
]

for (const [name, size] of sizes) {
  test.describe(`HUD menus (${name})`, () => {
    test('the menu unfolds, names each entry and folds with the button', async ({ page }) => {
      await ready(page, size)
      const quests = app(page).getByRole('button', { name: 'Misiones', exact: true })
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
      await expect(quests).toBeHidden()
      await menuButton(page).click()
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
      await expect(quests).toBeVisible()
      await expect(quests).toHaveAccessibleDescription(
        'Mira tu progreso y las actividades del nivel.'
      )
      await page.screenshot({ path: `test-results/hud-menu-open-${name}.png` })
      await menuButton(page).click()
      await expect(quests).toBeHidden()
    })

    test('Escape folds it and gives the focus back to its button', async ({ page }) => {
      await ready(page, size)
      await menuButton(page).focus()
      await page.keyboard.press('Enter')
      // From the keyboard the focus steps into the first entry.
      await expect(
        app(page).getByRole('group', { name: 'Menú del mapa' }).getByRole('button').first()
      ).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
      await expect(menuButton(page)).toBeFocused()
    })

    test('opening one closes the other, and a press outside folds it', async ({ page }) => {
      await ready(page, size)
      await toolsButton(page).click()
      await expect(toolsButton(page)).toHaveAttribute('aria-expanded', 'true')
      await menuButton(page).click()
      await expect(toolsButton(page)).toHaveAttribute('aria-expanded', 'false')
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
      await app(page)
        .locator('body')
        .click({ position: { x: size[0] / 2, y: size[1] / 2 } })
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    })

    test('the zoom is always at hand, outside the groups', async ({ page }) => {
      await ready(page, size)
      const zoom = app(page).getByRole('group', { name: 'Tamaño del mapa' })
      await zoom.getByRole('button', { name: 'Acercar', exact: true }).click()
      await zoom.getByRole('button', { name: 'Alejar', exact: true }).click()
      await toolsButton(page).click()
      // The list opens beside it.
      const list = app(page).getByRole('group', { name: 'Vista del mapa' })
      await expect(list.getByRole('button', { name: 'Pantalla completa' })).toBeVisible()
      await page.screenshot({ path: `test-results/hud-tools-open-${name}.png` })
      const [a, b] = [(await list.boundingBox())!, (await zoom.boundingBox())!]
      expect(a.x + a.width).toBeLessThanOrEqual(b.x)
    })

    test('a panel replaces the list, with the way back and the way out', async ({ page }) => {
      await ready(page, size)
      await menuButton(page).click()
      const menu = app(page).getByRole('group', { name: 'Menú del mapa' })
      const quests = menu.getByRole('button', { name: 'Misiones', exact: true })
      const settings = menu.getByRole('button', { name: 'Ajustes', exact: true })
      await settings.click()
      await expect(menu.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
      await expect(quests).toHaveCount(0)
      await expect(menu.getByRole('button', { name: 'Volver al menú' })).toBeFocused()
      await page.screenshot({ path: `test-results/hud-settings-${name}.png` })
      await menu.getByRole('switch', { name: 'Ahorro de datos' }).click()
      await expect(menu.getByRole('switch', { name: 'Ahorro de datos' })).toBeChecked()
      // Back to the entry it came from; Escape does the same, one step at a time.
      await menu.getByRole('button', { name: 'Volver al menú' }).click()
      await expect(settings).toBeFocused()
      await settings.click()
      await page.keyboard.press('Escape')
      await expect(quests).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(menuButton(page)).toBeFocused()
      await menuButton(page).click()
      await settings.click()
      await menu.getByRole('button', { name: 'Cerrar' }).click()
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    })

    test('a drag that starts on the map reaches it and folds the group', async ({ page }) => {
      await ready(page, size)
      await toolsButton(page).click()
      await expect(toolsButton(page)).toHaveAttribute('aria-expanded', 'true')
      // The list only covers what they show: the middle of the map takes the press.
      // Mouse coordinates are the host page's: add where the app's frame sits in it.
      const frame = await page.locator('#frame-wrap iframe').boundingBox()
      const x = (frame?.x ?? 0) + size[0] / 2
      const y = (frame?.y ?? 0) + size[1] / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 60, y + 30, { steps: 5 })
      await page.mouse.up()
      // The press was only listened to, not stopped: the group folds and the map got it.
      await expect(toolsButton(page)).toHaveAttribute('aria-expanded', 'false')
    })
  })
}

// The windows the course gives the map, a low one and a small phone among them.
for (const size of [
  [1536, 560],
  [1200, 680],
  [360, 640],
] as [number, number][])
  test(`every entry is inside the window at ${size.join('x')}`, async ({ page }) => {
    await ready(page, size)
    for (const button of [menuButton(page), toolsButton(page)]) {
      await button.click()
      const list = app(page).locator('.hud-fan-panel[data-open="true"]')
      await expect(list).toHaveCSS('opacity', '1')
      const fits = await list.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return (
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= innerWidth &&
          box.bottom <= innerHeight &&
          element.scrollHeight <= element.clientHeight
        )
      })
      expect(fits).toBe(true)
      await page
        .locator('#frame-wrap')
        .screenshot({ path: `test-results/map-${size.join('x')}-${await button.innerText()}.png` })
      await button.click()
    }
  })

test('reduced motion: the lists appear without a transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ready(page, [1280, 720])
  await menuButton(page).click()
  const duration = await app(page)
    .getByRole('group', { name: 'Menú del mapa' })
    .evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(duration).toBe('0s')
})
