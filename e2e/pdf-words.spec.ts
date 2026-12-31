import { expect, test, type Page } from '@playwright/test'
import { app } from './support.ts'

// A document for a screen reader: every page says its words without being scrolled to, and a page
// that is only a picture says so.

const DOCUMENT = '00000000-0000-4000-8000-0000000000d0'

type Mark = readonly [role: string, words: string]
// A page: words with no structure, marked words, or null for a drawing with no words.
const pdf = (pages: readonly (string | readonly Mark[] | null)[]) => {
  const objects = ['', '', '']
  const add = (body: string) => objects.push(body)
  const font = add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>')
  const kids: string[] = []
  const nodes: string[] = []
  const parents: string[] = []
  pages.forEach((page, index) => {
    const marks = Array.isArray(page) ? (page as readonly Mark[]) : null
    const drawing = marks
      ? marks
          .map(
            ([role, words], i) =>
              `/${role} <</MCID ${i}>> BDC BT /F 24 Tf 60 ${700 - i * 40} Td (${words}) Tj ET EMC`
          )
          .join('\n')
      : page === null
        ? '0.1 0.2 0.3 rg 60 600 300 100 re f'
        : `BT /F 24 Tf 60 700 Td (${page as string}) Tj ET`
    const content = add(`<</Length ${drawing.length}>>stream\n${drawing}\nendstream`)
    const own = add(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents ${content} 0 R/StructParents ${index}/Resources<</Font<</F ${font} 0 R>>>>>>`
    )
    kids.push(`${own} 0 R`)
    if (!marks) return
    const made = marks.map(
      ([role], i) => `${add(`<</Type/StructElem/S/${role}/P 3 0 R/Pg ${own} 0 R/K ${i}>>`)} 0 R`
    )
    nodes.push(...made)
    parents.push(`${index} [${made.join(' ')}]`)
  })
  objects[0] =
    '<</Type/Catalog/Pages 2 0 R/StructTreeRoot 3 0 R/MarkInfo<</Marked true>>/Lang(en)>>'
  objects[1] = `<</Type/Pages/Kids[${kids.join(' ')}]/Count ${kids.length}>>`
  objects[2] = `<</Type/StructTreeRoot/K[${nodes.join(' ')}]/ParentTree<</Nums[${parents.join(' ')}]>>>>`
  let file = '%PDF-1.7\n'
  const rows = objects.map((body, i) => {
    const at = String(file.length).padStart(10, '0')
    file += `${i + 1} 0 obj${body}endobj\n`
    return `${at} 00000 n \n`
  })
  const start = file.length
  return `${file}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${rows.join('')}trailer<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`
}

const open = async (page: Page, body: string) => {
  const step = {
    type: 'pdf',
    key: 'pdf000001',
    title: 'Reglamento',
    mandatory: false,
    revision: 1,
    assetId: DOCUMENT,
    ack: null,
    minSeconds: 0,
  }
  const welcome = {
    enabled: true,
    title: null,
    message: null,
    video: null,
    playOnEnter: true,
    show: 'first_visit',
    steps: [step],
  }
  await page.context().route(/\/assets\/[0-9a-f-]{36}$/, (route) =>
    route.fulfill({
      contentType: 'application/pdf',
      headers: { 'access-control-allow-origin': '*' },
      body,
    })
  )
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockWelcomeJson=${encodeURIComponent(JSON.stringify(welcome))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const pages = app(page)
    .getByRole('region', { name: /^Documento: / })
    .locator('[data-pdf-page]')
  await expect(pages.first()).toBeVisible({ timeout: 30_000 })
  return pages
}

test('every page says its words before it is scrolled to', async ({ page }) => {
  const pages = await open(page, pdf(['First', null, 'Third', 'Fourth', 'Fifth', 'Last words']))
  await expect(pages).toHaveText([
    'Página 1 de 6. First',
    'Página 2 de 6. Esta página es una imagen o está en blanco: no tiene texto que se pueda leer.',
    'Página 3 de 6. Third',
    'Página 4 de 6. Fourth',
    'Página 5 de 6. Fifth',
    'Página 6 de 6. Last words',
  ])
  // Its drawing still waits for the reader to come near.
  expect(
    await pages
      .last()
      .locator('canvas')
      .evaluate((node) => (node as HTMLCanvasElement).width)
  ).toBeLessThanOrEqual(300)
})

test('the headings the file marks are headings', async ({ page }) => {
  const pages = await open(
    page,
    pdf([
      [
        ['H1', 'Course rules'],
        ['P', 'Be kind.'],
      ],
    ])
  )
  await expect(
    pages.first().getByRole('heading', { name: 'Course rules', level: 2 })
  ).toBeAttached()
  const words = pages.first().getByText('Be kind.', { exact: true })
  await expect(words).toHaveAttribute('lang', 'en')
})
