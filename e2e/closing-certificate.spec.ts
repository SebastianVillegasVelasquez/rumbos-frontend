import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app, skipTour, walkOn, settle } from './support.ts'
import { closingCard, closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'
import { TrainerMock } from './trainerMock.ts'

// The certificate as the closing's last step, against the mock host (cmid 116 is a
// mod_customcert activity there). Moodle itself, its restriction and the real plugin are not
// part of this: the host's "forbidden" scenario plays a certificate not earned yet.

const CERTIFICATE_CMID = 116
const base = { mandatory: true, revision: 1 }
const content = {
  ...base,
  type: 'html',
  key: 'closehtml1',
  title: 'Lo que lograste',
  html: '<p>Terminaste el nivel.</p>',
  css: null,
  ack: null,
  minSeconds: 0,
}
const final = {
  ...base,
  type: 'assessment',
  key: 'closefinal1',
  title: 'Evaluación final',
  purpose: 'final',
}
const certificate = {
  ...base,
  type: 'moodle_activity',
  key: 'closecert01',
  title: 'Tu certificado',
  cmid: CERTIFICATE_CMID,
}
const LOCKED = 'Tu certificado aún no está disponible. Se habilita cuando completas el curso.'

const closing = (steps: object[]) => ({
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps,
})

const scenario = (page: Page, value: string) =>
  page.locator('label:has-text("activity scenario") select').selectOption(value)

const load = async (page: Page, steps: object[], query = '') => {
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  const json = encodeURIComponent(JSON.stringify(closing(steps)))
  await input.fill(`${current.split('?')[0]}?mockStableIds=1${query}&mockClosingJson=${json}`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level.waitFor({ timeout: 8000 })
  await level.click()
}

const student = async (
  page: Page,
  context: BrowserContext,
  status: { value: object },
  // After a passed check-in the congratulations are in front: the first-visit note waits.
  { note: noteFirst = true } = {}
) => {
  await new TrainerMock({}).install(context)
  await serveClosingStatus(context, status)
  await page.goto('/mock-host/index.html')
  await load(page, [content, final, certificate], '&mockWelcome=disabled')
  if (!noteFirst) return
  const note = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await note.waitFor({ timeout: 8000 })
  await note.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })
const next = (page: Page) => dialog(page).getByRole('button', { name: /^(Continuar|Terminar)$/ })
const open = (page: Page) =>
  dialog(page).getByRole('button', { name: 'Abrir certificado: Tu certificado' })
const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(`${name}.png`) })

// A passed check-in: congratulations, then the closing, which has no final for this student.
const toCertificateWithoutFinal = async (page: Page, context: BrowserContext) => {
  const status = closingStatus('not_required_passed_checkin', {
    eligibility: { state: 'eligible' },
  })
  await student(page, context, { value: status }, { note: false })
  await app(page).getByTestId('congratulations').getByRole('button', { name: 'Continuar' }).click()
  await expect(dialog(page).getByText('Paso 1 de 2 · Lectura')).toBeVisible()
  await walkOn(dialog(page))
  await expect(dialog(page).getByText('Paso 2 de 2 · Certificado')).toBeVisible()
}

test.describe('certificate step: the student', () => {
  test('passed check-in: the certificate is last and done only after opened and closed', async ({
    page,
    context,
  }) => {
    await toCertificateWithoutFinal(page, context)
    await expect(next(page)).toHaveAttribute('aria-disabled', 'true')
    await expect(dialog(page).getByText(/Abre el certificado y ciérralo/)).toBeVisible()
    await shot(page, 'certificate-ready')
    await scenario(page, 'opens, closes after 1 s')
    await open(page).click()
    await expect(dialog(page).getByText('Ya viste esta actividad.')).toBeVisible({ timeout: 8000 })
    await settle(dialog(page))
    await expect(next(page)).toHaveAttribute('aria-disabled', 'false')
    await expect(dialog(page).getByText(/emitid|descargad/i)).toHaveCount(0)
    await shot(page, 'certificate-seen')
    await walkOn(dialog(page))
    await expect(dialog(page)).toHaveCount(0)
  })

  test('not available yet: neutral, Continue closed, Atrás and the way to the map work', async ({
    page,
    context,
  }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await toCertificateWithoutFinal(page, context)
    await scenario(page, 'forbidden')
    await open(page).click()
    await expect(dialog(page).getByText(LOCKED)).toBeVisible()
    await expect(next(page)).toHaveAttribute('aria-disabled', 'true')
    await expect(
      dialog(page).getByRole('button', { name: 'Reintentar: Tu certificado' })
    ).toBeVisible()
    await expect(
      dialog(page).getByRole('button', { name: 'Continuar de todos modos' })
    ).toHaveCount(0)
    await expect(dialog(page).getByRole('alert')).toHaveCount(0)
    await shot(page, 'certificate-not-available')
    expect(errors).toEqual([])

    await dialog(page).getByRole('button', { name: 'Atrás' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Lo que lograste' })).toBeVisible()
    await walkOn(dialog(page))
    await dialog(page).getByRole('button', { name: 'Volver al mapa' }).click()
    await expect(dialog(page)).toHaveCount(0)
    await expect(closingCard(page)).toBeVisible()
  })

  test('a final not passed has no certificate step; a pass brings it', async ({
    page,
    context,
  }) => {
    // Twelve items across five sections: slow in WebKit.
    test.slow()
    const status = {
      value: closingStatus('required', { eligibility: { state: 'eligible' } }),
    }
    await student(page, context, status)
    await enterFromCard(page)
    await expect(dialog(page).getByText('Paso 1 de 2 · Lectura')).toBeVisible()
    await shot(page, 'closing-final-not-passed')
    await walkOn(dialog(page))
    await dialog(page).getByRole('button', { name: 'Empezar la evaluación' }).click()
    await dialog(page).getByRole('button', { name: 'Empezar', exact: true }).click()
    for (let section = 1; section <= 5; section++) {
      await expect(
        dialog(page)
          .getByText(new RegExp(`Sección ${section} de 5`))
          .first()
      ).toBeVisible()
      await answerSection(page)
      if (section < 5) await dialog(page).getByRole('button', { name: 'Siguiente sección' }).click()
    }
    await dialog(page).getByRole('button', { name: 'Revisar y entregar' }).first().click()
    await dialog(page).getByRole('button', { name: 'Entregar', exact: true }).click()
    // The backend's verdict on this attempt, read again once it is submitted.
    status.value = closingStatus('passed', { eligibility: { state: 'in_progress' } })
    await dialog(page).getByRole('button', { name: 'Sí, entregar' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Tu resultado' })).toBeVisible({
      timeout: 20_000,
    })
    await next(page).first().click()
    await expect(dialog(page).getByText('Paso 3 de 3 · Certificado')).toBeVisible()
    await expect(open(page)).toBeVisible()
  })
})

const answerSection = async (page: Page) => {
  const frame = dialog(page)
  const groups = frame.getByRole('radiogroup')
  // count() does not wait: the questions arrive after the section's title.
  await expect(groups.or(frame.locator('textarea, input, .exam-pick')).first()).toBeVisible()
  for (let i = 0; i < (await groups.count()); i++)
    await groups.nth(i).getByRole('radio').first().click({ force: true })
  const clips = frame.locator('ul[aria-label="Audios"] button.exam-pick')
  for (let i = 0; i < (await clips.count()); i++) {
    await clips.nth(i).click()
    await frame.locator('ul[aria-label="Lugares"] button.exam-pick').nth(i).click()
  }
  for (const label of ['Name', 'Country'])
    if (await frame.getByLabel(label, { exact: true }).count())
      await frame.getByLabel(label, { exact: true }).fill('Ana')
  if (await frame.getByLabel('Espacio 1').count()) {
    await frame.getByLabel('Espacio 1').fill('Maria Lopez')
    await frame.getByLabel('Espacio 2').fill('twenty')
  }
  const written = frame.locator('textarea')
  for (let i = 0; i < (await written.count()); i++) await written.nth(i).fill('Ana Lopez')
}

test.describe('certificate step: the editor', () => {
  test('labels the certificate, says who gets it and warns when it precedes the final', async ({
    page,
  }) => {
    await page.goto('/mock-host/index.html')
    await page.locator('label:has-text("role") select').selectOption('editor')
    await page.locator('label:has-text("editing on") input').check()
    await load(page, [content, final])
    await app(page)
      .getByRole('button', { name: /^Apariencia/ })
      .first()
      .click()
    await app(page).getByRole('button', { name: 'Cierre', exact: true }).first().click()
    const tab = app(page)
    await tab.getByRole('button', { name: 'Actividad de Moodle', exact: true }).click()
    const picker = tab.getByLabel('Actividad del curso', { exact: true })
    await picker.selectOption({ label: 'Certificado de cierre · Certificado' })
    await expect(tab.getByText(/El certificado se restringe en Moodle/)).toBeVisible()
    const warning = tab.getByText(/Hay un certificado antes de la evaluación final/)
    // Added after the final: in its place.
    await expect(warning).toHaveCount(0)
    await shot(page, 'editor-certificate-last')
    await tab.getByRole('button', { name: /^Subir paso: Certificado de cierre/ }).click()
    await expect(warning).toBeVisible()
    // The moved card is still drawn (it was empty with the warning inside the fieldset).
    const moved = tab.locator('ol[aria-label="Flujo de cierre"] > li').nth(1)
    await expect(moved.getByText('Certificado de cierre').first()).toBeInViewport()
    await shot(page, 'editor-certificate-before-final')
  })
})
