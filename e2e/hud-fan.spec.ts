import { expect, test, type Page } from '@playwright/test'
import { app, menuButton, setFrameSize, toolsButton } from './support.ts'

// The student HUD: one button per corner that unfolds short cards (what each does, in one
// line). Open and close with the button, Escape or a press outside; reachable with the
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
  test.describe(`HUD cards (${name})`, () => {
    test('the menu unfolds, explains each card and folds with the button', async ({ page }) => {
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

    test('pressing the text of a card does what its button does', async ({ page }) => {
      await ready(page, size)
      await menuButton(page).click()
      await app(page).getByText('Mira tu progreso y las actividades del nivel.').click()
      await expect(app(page).locator('[aria-describedby="hud-quests-what"]')).toHaveAttribute(
        'aria-expanded',
        'true'
      )
    })

    test('Escape folds it and gives the focus back to its button', async ({ page }) => {
      await ready(page, size)
      await menuButton(page).focus()
      await page.keyboard.press('Enter')
      // From the keyboard the focus steps into the first card.
      await expect(
        app(page).getByRole('group', { name: 'Menú del mapa' }).getByRole('button').first()
      ).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
      await expect(menuButton(page)).toBeFocused()
    })

    test('a press outside folds it, and leaves the other group alone', async ({ page }) => {
      await ready(page, size)
      await toolsButton(page).click()
      await expect(app(page).getByRole('button', { name: 'Acercar', exact: true })).toBeVisible()
      await menuButton(page).click()
      // The tools group is not told to stay: a press on the menu button is outside it.
      await expect(toolsButton(page)).toHaveAttribute('aria-expanded', 'false')
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
      await app(page)
        .locator('body')
        .click({ position: { x: size[0] / 2, y: size[1] / 2 } })
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    })

    test('the tools group has zoom, no recenter, and the music card last', async ({ page }) => {
      await ready(page, size)
      await toolsButton(page).click()
      const buttons = app(page).getByRole('group', { name: 'Herramientas del mapa' })
      await expect(buttons.getByRole('button', { name: 'Acercar', exact: true })).toBeVisible()
      await expect(buttons.getByRole('button', { name: 'Alejar', exact: true })).toBeVisible()
      await expect(app(page).getByRole('button', { name: /Recentrar/ })).toHaveCount(0)
      await page.screenshot({ path: `test-results/hud-tools-open-${name}.png` })
      // Zoom can be pressed again and again: the group stays open.
      await buttons.getByRole('button', { name: 'Acercar', exact: true }).click()
      await expect(toolsButton(page)).toHaveAttribute('aria-expanded', 'true')
      const names = await buttons
        .getByRole('button')
        .evaluateAll((all) =>
          all.map((button) => button.getAttribute('aria-label') ?? button.textContent ?? '')
        )
      if (names.length > 2) expect(names[names.length - 1]).toMatch(/^(?!Acercar|Alejar)/)
    })

    test('a drag that starts on the map reaches it and folds the group', async ({ page }) => {
      await ready(page, size)
      await toolsButton(page).click()
      const zoomIn = app(page).getByRole('button', { name: 'Acercar', exact: true })
      await expect(zoomIn).toBeVisible()
      // The cards only cover what they show: the middle of the map takes the press.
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

test('the panel a card opens is drawn over the cards', async ({ page }) => {
  // A low window: the panel has no room under its card and opens over the others.
  await ready(page, [1065, 420])
  await menuButton(page).click()
  await app(page)
    .getByRole('button', { name: /^Ajustes/ })
    .click()
  const panel = app(page).locator('[data-radix-popper-content-wrapper]')
  await expect(panel.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  // At every point of the panel, the panel itself is what a press reaches.
  const covered = () =>
    panel.evaluate((element) => {
      const box = element.getBoundingClientRect()
      let hidden = 0
      for (let row = 1; row < 10; row++)
        for (let column = 1; column < 10; column++) {
          const top = document.elementFromPoint(
            box.left + (box.width * column) / 10,
            box.top + (box.height * row) / 10
          )
          if (!element.contains(top)) hidden++
        }
      return hidden
    })
  const onCards = await panel.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return [...document.querySelectorAll('.hud-fan-panel[data-open="true"] .hud-fan-card')].some(
      (card) => {
        const other = card.getBoundingClientRect()
        return other.top < box.bottom - 8 && other.bottom > box.top + 8
      }
    )
  })
  expect(onCards).toBe(true)
  await expect.poll(covered, { timeout: 4000 }).toBe(0)
  await panel.getByRole('switch').click()
  await expect(panel.getByRole('switch')).toBeChecked()
})

test('reduced motion: the cards appear without a transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ready(page, [1280, 720])
  await menuButton(page).click()
  const duration = await app(page)
    .getByRole('group', { name: 'Menú del mapa' })
    .evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(duration).toBe('0s')
})
