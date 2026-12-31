import assert from 'node:assert/strict'
import { it } from 'node:test'
import { pdfBlocks, pdfLanguage } from './pdfText.ts'

const mark = (id: string, ...words: string[]) => [
  { type: 'beginMarkedContentProps', id },
  ...words.map((str) => ({ str, hasEOL: false })),
  { type: 'endMarkedContent' },
]
const content = (id: string) => ({ type: 'content', id })

it('joins the words of a page that has no structure', () => {
  const items = [{ str: 'Welcome', hasEOL: true }, { str: 'to the  course' }]
  assert.deepEqual(pdfBlocks(items, null), [{ kind: 'text', text: 'Welcome to the course' }])
})

it('says that a page of pictures has no words', () => {
  assert.deepEqual(pdfBlocks([], null), [])
  assert.deepEqual(pdfBlocks([{ str: ' ' }], { role: 'Root', children: [] }), [])
})

it('keeps the headings and lists the file marks', () => {
  const items = [...mark('a', 'Rules'), ...mark('b', 'Be ', 'kind.'), ...mark('c', 'One')]
  const tree = {
    role: 'Root',
    children: [
      { role: 'H2', children: [content('a')] },
      {
        role: 'Sect',
        children: [{ role: 'P', children: [{ role: 'Span', children: [content('b')] }] }],
      },
      {
        role: 'L',
        children: [{ role: 'LI', children: [{ role: 'LBody', children: [content('c')] }] }],
      },
    ],
  }
  assert.deepEqual(pdfBlocks(items, tree), [
    { kind: 'heading', level: 2, text: 'Rules' },
    { kind: 'text', text: 'Be kind.' },
    { kind: 'item', text: 'One' },
  ])
})

it('reads the description of a picture', () => {
  const tree = {
    role: 'Root',
    children: [{ role: 'Figure', alt: 'A map of Bogotá', children: [] }],
  }
  assert.deepEqual(pdfBlocks([], tree), [{ kind: 'text', text: 'A map of Bogotá' }])
})

it('loses no words when only part of the page is marked', () => {
  const items = [
    ...mark('a', 'Rules'),
    { str: '', hasEOL: true },
    { str: 'Everything else on the page' },
  ]
  const tree = { role: 'Root', children: [{ role: 'H1', children: [content('a')] }] }
  assert.deepEqual(pdfBlocks(items, tree), [
    { kind: 'text', text: 'Rules Everything else on the page' },
  ])
})

it('takes the language of the file only when it is one', () => {
  assert.equal(pdfLanguage({ Language: 'en-US' }), 'en-US')
  assert.equal(pdfLanguage({ Language: 'x' }), undefined)
  assert.equal(pdfLanguage({ Language: null }), undefined)
  assert.equal(pdfLanguage(null), undefined)
})
