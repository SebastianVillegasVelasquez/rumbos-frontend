import { expect, test, type Page } from '@playwright/test'

// A level's theme in the standalone editor against the mock backend: nothing
// changes without one, the draft previews live, and a bad font is refused.
// Set CAPTURE_DIR to also keep screenshots.

const rail = (page: Page) => page.getByRole('navigation', { name: 'Secciones del editor' })

const shot = async (page: Page, name: string) => {
  const dir = process.env.CAPTURE_DIR
  if (!dir) return
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${dir}/${test.info().project.name}-${name}.png` })
}

const openLevel = async (page: Page) => {
  await page.goto('/')
  await page.getByText('Fundamentos de programación').first().click()
  await page.locator('[data-level-open]').first().click()
  await rail(page).waitFor()
}

const openThemeTab = async (page: Page) => {
  await rail(page)
    .getByRole('button', { name: /^Apariencia/ })
    .click()
  await page
    .getByRole('navigation', { name: 'Subsecciones' })
    .getByRole('button', { name: 'Tema', exact: true })
    .click()
}

const rootStyle = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute('style') ?? '')

const cssVar = (page: Page, name: string) =>
  page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)

test.use({ viewport: { width: 1366, height: 768 } })

test('without a theme nothing is set; the draft previews, saves and can be undone', async ({
  page,
}) => {
  await openLevel(page)
  expect(await rootStyle(page)).not.toContain('--color-')
  await expect(page).toHaveTitle(/Rumbos/)
  await shot(page, 'mapa-sin-tema')

  await openThemeTab(page)
  await page.getByLabel('Estilo base').selectOption('fontur')
  await page.getByRole('button', { name: 'Dorado solar' }).click()
  await page.getByLabel('Nombre que ven los estudiantes').fill('La región de los encuentros')

  await expect.poll(() => cssVar(page, '--color-header')).toBe('#962d46')
  expect(await cssVar(page, '--color-accent')).toBe('#ffc425')
  await expect(page.getByText(/poco contraste/)).toBeVisible()
  await expect(page).toHaveTitle(/La región de los encuentros/)
  await shot(page, 'editor-tema-fontur-dorado')

  await page
    .getByRole('region', { name: 'Apariencia' })
    .getByRole('button', { name: 'Guardar', exact: true })
    .click()
  await expect(page.getByText('Cambios sin guardar')).toHaveCount(0)
  await page.getByRole('button', { name: 'Volver al mapa' }).click()
  expect(await cssVar(page, '--color-header')).toBe('#962d46')
  await shot(page, 'mapa-fontur-dorado')

  await openThemeTab(page)
  await page.getByLabel('Estilo base').selectOption('rumbos')
  await page.getByRole('button', { name: 'El del estilo' }).click()
  await page.getByLabel('Nombre que ven los estudiantes').fill('')
  await expect.poll(() => rootStyle(page)).not.toContain('--color-')
  await expect(page).toHaveTitle(/Rumbos/)
})

test('a file that is not a font is refused', async ({ page }) => {
  await openLevel(page)
  await openThemeTab(page)
  await page.getByText('Declaro que tengo licencia').click()
  await page.getByTestId('theme-font-file').setInputFiles({
    name: 'fuente.woff2',
    mimeType: 'font/woff2',
    buffer: Buffer.from('<html>no soy una fuente</html>'),
  })
  await expect(page.getByRole('alert')).toContainText('no es una fuente WOFF2')
})

for (const font of ['nunito-sans', 'verdana']) {
  test(`on a phone ${font} keeps the page inside its width`, async ({ page }) => {
    await openLevel(page)
    await openThemeTab(page)
    await page.getByLabel('Tipografía de texto').selectOption(font)
    await page.getByLabel('Tipografía de títulos').selectOption(font)
    await page.getByRole('button', { name: 'Volver al mapa' }).click()
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await cssVar(page, '--font-body')).toMatch(/Nunito|Verdana/)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
    expect(overflow).toBeLessThanOrEqual(0)
    await shot(page, `movil-${font}`)
  })
}
