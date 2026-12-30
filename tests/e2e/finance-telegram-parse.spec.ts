import { test, expect } from '@playwright/test'
import { DEFAULT_CATEGORIES } from '../../lib/mfc/defaults'
import { parseExpenses } from '../../lib/mfc/telegram/parse'
import type { MfcCategory } from '../../lib/mfc/types'

/**
 * What the bot makes of a message. The rule behind every case: a sum is
 * recorded only when there is one way to read it, and a message with two
 * readings is asked about rather than guessed at.
 */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')

const TODAY = '2026-12-30'
const categories = DEFAULT_CATEGORIES.map((c, order): MfcCategory => ({
  ...c, id: c.name, color: '', monthlyLimit: 0, archived: false, order, createdAt: '', updatedAt: '',
}))

/** "25000 UZS Transport | note", with the date when it is not today; or the reason it was refused. */
const read = (text: string, base: 'UZS' | 'USD' = 'UZS') => parseExpenses(text, categories, base, TODAY).map((r) => {
  if (!r.ok) return `✗ ${r.reason}`
  const { amount, currency, date, categoryId, note } = r.value
  return [`${amount} ${currency}`, categoryId, date !== TODAY && date, note && `| ${note}`].filter(Boolean).join(' ')
})

const ONE: Record<string, string> = {
  // As the bot has always read them.
  'такси 25000': '25000 UZS Transport',
  '25к продукты': '25000 UZS Groceries',
  'вчера кафе 45 000 обед с Аброром': '45000 UZS Café & dining 2026-12-29 | обед с Аброром',
  '20$ подписка': '20 USD Entertainment',
  'такси 25 000 сум': '25000 UZS Transport',
  'кофе 25.000': '25000 UZS Café & dining',
  '25тыс такси': '25000 UZS Transport',
  '1,5 млн ремонт': '1500000 UZS Repairs',
  '/add такси 25000': '25000 UZS Transport',
  '25000': '25000 UZS',

  // A count next to a price.
  '2 такси 50000': '50000 UZS Transport | 2',
  'обед на 3 человека 150000': '150000 UZS Café & dining | на 3 человека',
  'iphone 15 12 000 000': '12000000 UZS | iphone 15',
  'iphone 2024 12000000': '12000000 UZS | iphone 2024',
  '2 кофе 40к': '40000 UZS Café & dining | 2',
  'дом 5 комната 100000': '100000 UZS Home & rent | 5 комната',
  'молоко 1.5 л 18000': '18000 UZS Groceries | 1.5 л',
  'ткань 5 м 200000': '200000 UZS | ткань 5 м',

  // Millions, thousands, and their decimal point.
  '1.5 млн ремонт': '1500000 UZS Repairs',
  '1.250 млн ремонт': '1250000 UZS Repairs',
  '1 млн 200 тыс ремонт': '1200000 UZS Repairs',
  '2.5к кофе': '2500 UZS Café & dining',
  '5м аренда': '5000000 UZS Home & rent',
  'такси 25 ming': '25000 UZS Transport',
  'такси 25 минг сўм': '25000 UZS Transport',

  // A price in another currency is not a date.
  '4.5$ кофе': '4.5 USD Café & dining',
  'кофе $4.5': '4.5 USD Café & dining',
  'кофе 4.5 usd': '4.5 USD Café & dining',
  '100 долларов подарок': '100 USD Gifts',
  'купил доллары 500000': '500000 UZS | купил доллары',

  // Days.
  '5.09 такси 20000': '20000 UZS Transport 2026-09-05',
  '5 сентября такси 20000': '20000 UZS Transport 2026-09-05',
  'такси 20000 kecha': '20000 UZS Transport 2026-12-29',
  '2026-12-01 такси 20000': '20000 UZS Transport 2026-12-01',

  // The note as it was typed.
  'такси: 25000': '25000 UZS Transport',
  'такси-25000': '25000 UZS Transport',
  'Подарок Мадине 300к': '300000 UZS Gifts | Мадине',

  // Not recorded, and why.
  'привет': '✗ no-amount',
  'кофе 15': '✗ too-small',
  'такси 0': '✗ too-small',
  'такси 25000 обед 40000': '✗ several',
  'такси 25000 500': '✗ several',
  '1 млн 200 ремонт': '✗ several',
  'ткань 5 м 200к': '✗ several',
  '+998901234567': '✗ bad-amount',
  '31.02 такси 20000': '✗ bad-date',
  '2026-13-45 такси 20000': '✗ bad-date',
  'завтра такси 20000': '✗ future-date',
  '31.12 такси 20000': '✗ future-date',
}

test('one message, one expense', () => {
  for (const [text, result] of Object.entries(ONE)) expect.soft(read(text), text).toEqual([result])
})

test('several expenses in one message', () => {
  const both = ['25000 UZS Transport', '40000 UZS Café & dining']
  expect(read('такси 25000\nобед 40000')).toEqual(both)
  expect(read('такси 25000, обед 40000')).toEqual(both)
  expect(read('вчера:\nтакси 25000\nобед 40000')).toEqual(both.map((line) => `${line} 2026-12-29`))
  // One line that cannot be read does not take the others with it.
  expect(read('такси 25000\n31.02 обед 40000')).toEqual([both[0], '✗ bad-date'])
  expect(read('такси 25000\n\nпотом 15')).toHaveLength(1)
})

test('a line without a price belongs to its neighbour', () => {
  expect(read('обед\n45000')).toEqual(['45000 UZS Café & dining'])
  expect(read('такси 25000\nс Аброром')).toEqual(['25000 UZS Transport | с Аброром'])
  // A comma is not always the end of an expense.
  expect(read('подарок 25к, цветы')).toEqual(['25000 UZS Gifts | цветы'])
})

test('in a currency with cents a small number is a price', () => {
  expect(read('coffee 4.50', 'USD')).toEqual(['4.5 USD Café & dining'])
  expect(read('2 coffee 9', 'USD')).toEqual(['9 USD Café & dining | 2'])
})
