import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { app, menuButton, openMenu } from './support.ts'

// The guided tour of the map against the mock host, which plays contract v5.14: it announces
// capabilities.tour and remembers the version the user finished (like the Moodle preference),
// and Brújula and the tutor only when asked to.

interface Options {
  brujula?: 'on' | 'off'
  tutor?: 'on' | 'off'
  tour?: 'host' | 'off'
  frame?: 'desktop' | 'phone'
}

const setUp = async (page: Page, options: Options = {}) => {
  await page.goto('/mock-host/index.html')
  await page
    .locator('label:has-text("brujula capability") select')
    .selectOption(options.brujula ?? 'on')
  await page
    .locator('label:has-text("tutor capability") select')
    .selectOption(options.tutor ?? 'on')
  await page.locator('label:has-text("tour memory") select').selectOption(options.tour ?? 'host')
  await page.locator('label:text-is("frame") select').selectOption(options.frame ?? 'desktop')
}

const load = async (page: Page) => {
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level.waitFor({ timeout: 8000 })
  await level.click()
  // The demo map opens an info bubble on the first visit; the tour comes after it.
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
}

// After reloading the app it may open straight on the map it was on, or on the list of levels.
const reopen = async (page: Page) => {
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level
    .waitFor({ timeout: 4000 })
    .then(() => level.click())
    .catch(() => undefined)
}

const tour = (page: Page) => app(page).getByRole('dialog', { name: 'Recorrido por el mapa' })
const title = (page: Page) => tour(page).getByRole('heading', { level: 2 })
const progress = async (page: Page) =>
  (await tour(page).locator('p').first().textContent())?.trim() ?? ''

// Goes through every step, returning each step's title.
const walk = async (page: Page, each?: (n: number, name: string) => Promise<void>) => {
  const titles: string[] = []
  for (let n = 1; n < 40; n++) {
    await expect(title(page)).toBeVisible()
    const name = (await title(page).textContent()) ?? ''
    titles.push(name)
    await each?.(n, name)
    const last = tour(page).getByRole('button', { name: 'Entendido' })
    if (await last.isVisible()) {
      await last.click()
      return titles
    }
    await tour(page).getByRole('button', { name: 'Siguiente' }).click()
    await expect(title(page)).not.toHaveText(name)
  }
  throw new Error('the tour never ended')
}

test.describe('guided tour', () => {
  test('starts by itself after the welcome, one step per button, then bubbles, then what to do', async ({
    page,
  }) => {
    await setUp(page)
    await load(page)
    await expect(tour(page)).toBeVisible()
    await expect(tour(page).getByRole('button', { name: 'Omitir' })).toBeVisible()
    expect(await progress(page)).toMatch(/^Paso 1 de \d+$/)
    const total = Number((await progress(page)).match(/de (\d+)/)![1])

    const titles = await walk(page)
    expect(titles).toHaveLength(total)
    expect(titles[0]).toBe('Menú del mapa')
    expect(titles.at(-1)).toBe('Qué debes hacer')
    // The buttons come first, in the order of the groups, with what the host announced.
    for (const expected of [
      'Misiones',
      'Tutor virtual',
      'Brújula',
      'Ver el recorrido',
      'Acercar',
      'Alejar',
    ])
      expect(titles).toContain(expected)
    expect(titles.indexOf('Menú del mapa')).toBeLessThan(titles.indexOf('Herramientas del mapa'))
    expect(titles.indexOf('Herramientas del mapa')).toBeLessThan(titles.indexOf('Las burbujas'))
    expect(titles.indexOf('Completada')).toBeLessThan(titles.indexOf('Qué debes hacer'))

    // It closes, gives the focus back to the map's controls, and leaves nothing behind.
    await expect(tour(page)).toHaveCount(0)
    await expect(app(page).getByTestId('tour-spotlight')).toHaveCount(0)
    await expect(menuButton(page)).toBeFocused()
  })

  test('unfolds the group it explains and folds it when it moves on', async ({ page }) => {
    await setUp(page)
    await load(page)
    const menu = menuButton(page)
    const tools = app(page).getByRole('button', { name: 'Herramientas del mapa', exact: true })
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await tour(page).getByRole('button', { name: 'Siguiente' }).click() // Niveles or Misiones
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    for (let i = 0; i < 20 && (await title(page).textContent()) !== 'Herramientas del mapa'; i++)
      await tour(page).getByRole('button', { name: 'Siguiente' }).click()
    await expect(title(page)).toHaveText('Herramientas del mapa')
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await tour(page).getByRole('button', { name: 'Siguiente' }).click()
    await expect(tools).toHaveAttribute('aria-expanded', 'true')
    await tour(page).getByRole('button', { name: 'Omitir' }).click()
    await expect(tools).toHaveAttribute('aria-expanded', 'false')
  })

  test('Omitir and Escape end it, and it does not come back after reloading', async ({ page }) => {
    await setUp(page)
    await load(page)
    await tour(page).getByRole('button', { name: 'Omitir' }).click()
    await expect(tour(page)).toHaveCount(0)
    await page.getByRole('button', { name: '(Re)load app' }).click()
    await reopen(page)
    await expect(menuButton(page)).toBeVisible()
    await page.waitForTimeout(1200)
    await expect(tour(page)).toHaveCount(0)
  })

  test('Escape ends it too', async ({ page }) => {
    await setUp(page)
    await load(page)
    await expect(tour(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tour(page)).toHaveCount(0)
  })

  test('keeps the keyboard on its card', async ({ page }) => {
    await setUp(page)
    await load(page)
    const next = tour(page).getByRole('button', { name: 'Siguiente' })
    await expect(next).toBeFocused()
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      const inside = await app(page)
        .locator('body')
        .evaluate((body) => {
          const dialog = body.querySelector('[data-testid="guided-tour"]')
          return Boolean(dialog?.contains(document.activeElement))
        })
      expect(inside).toBe(true)
    }
  })

  test('can be seen again on request, from the first step', async ({ page }) => {
    await setUp(page)
    await load(page)
    await tour(page).getByRole('button', { name: 'Omitir' }).click()
    await expect(tour(page)).toHaveCount(0)
    await openMenu(page)
    await app(page).getByRole('button', { name: 'Ver el recorrido', exact: true }).click()
    await expect(tour(page)).toBeVisible()
    await expect(title(page)).toHaveText('Menú del mapa')
    expect(await progress(page)).toMatch(/^Paso 1 de/)
  })

  test('leaves out what the host did not announce', async ({ page }) => {
    await setUp(page, { brujula: 'off', tutor: 'off' })
    await load(page)
    const titles = await walk(page)
    expect(titles).not.toContain('Brújula')
    expect(titles).not.toContain('Tutor virtual')
    expect(titles).toContain('Misiones')
  })

  test('without a host that remembers it, the browser does', async ({ page }) => {
    await setUp(page, { tour: 'off' })
    await load(page)
    await tour(page).getByRole('button', { name: 'Omitir' }).click()
    await page.getByRole('button', { name: '(Re)load app' }).click()
    await reopen(page)
    await expect(menuButton(page)).toBeVisible()
    await page.waitForTimeout(1200)
    await expect(tour(page)).toHaveCount(0)
  })

  test('tells the host which version was finished, and nothing else', async ({ page }) => {
    await setUp(page)
    await load(page)
    await tour(page).getByRole('button', { name: 'Omitir' }).click()
    await expect(page.locator('#log')).toContainText('app→host rumbos:tour-done')
    await expect(page.locator('#log')).toContainText(/rumbos:tour-done\s+version=1/)
  })

  for (const frame of ['desktop', 'phone'] as const) {
    test(`the card never covers what it highlights (${frame})`, async ({ page }) => {
      await setUp(page, { frame })
      await load(page)
      await walk(page, async (n, name) => {
        // The highlight moves on the next frame: wait for it to settle on this step.
        await expect
          .poll(
            async () => {
              const box = await app(page).getByTestId('tour-spotlight').boundingBox()
              const card = await tour(page).boundingBox()
              if (!card) return 'no card'
              // A step that points at nothing dims everything: no hole to keep clear.
              const stage = await app(page).locator('body').boundingBox()
              if (!box || (stage && box.width >= stage.width - 1)) return 'clear'
              const overlap =
                card.x < box.x + box.width &&
                card.x + card.width > box.x &&
                card.y < box.y + box.height &&
                card.y + card.height > box.y
              return overlap ? `card ${JSON.stringify(card)} hole ${JSON.stringify(box)}` : 'clear'
            },
            { message: `step ${n} ${name}` }
          )
          .toBe('clear')
      })
    })
  }

  test('a slow device does not skip steps that are there', async ({ page }) => {
    // Every frame arrives later than the wait for a missing button.
    await page.addInitScript(() => {
      window.requestAnimationFrame = (callback) =>
        window.setTimeout(() => callback(performance.now()), 600)
      window.cancelAnimationFrame = (handle) => window.clearTimeout(handle)
    })
    await setUp(page)
    await load(page)
    await expect(title(page)).toHaveText('Menú del mapa')
    await page.waitForTimeout(1500)
    await expect(title(page)).toHaveText('Menú del mapa')
  })

  test('with reduced motion nothing is animated', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await setUp(page)
    await load(page)
    const animated = await app(page)
      .locator('body')
      .evaluate(() =>
        Array.from(
          document.querySelectorAll('[data-testid="guided-tour"], [data-testid="tour-spotlight"]')
        ).map(
          (element) =>
            getComputedStyle(element).transitionDuration +
            '|' +
            getComputedStyle(element).animationName
        )
      )
    for (const style of animated) expect(style).toMatch(/^0s\|none$/)
  })
})

// Screenshots of every step, for the pull request: TOUR_SHOTS=<folder> pnpm exec playwright test guided-tour
test.describe('guided tour screenshots', () => {
  test.skip(!process.env.TOUR_SHOTS, 'set TOUR_SHOTS to a folder to take them')
  for (const frame of ['desktop', 'phone'] as const) {
    test(`every step (${frame})`, async ({ page }) => {
      const folder = process.env.TOUR_SHOTS!
      mkdirSync(folder, { recursive: true })
      await setUp(page, { frame })
      await load(page)
      await walk(page, async (n) => {
        await page.waitForTimeout(250)
        await page.locator('#frame-wrap').screenshot({
          path: `${folder}/${frame}-${String(n).padStart(2, '0')}.png`,
        })
      })
    })
  }
})
