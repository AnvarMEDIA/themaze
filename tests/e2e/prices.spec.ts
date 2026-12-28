import { test, expect } from '@playwright/test'
import { PRICES, REVISIONS, priceSentence, revisionsSentence, termSentence, type Prices } from '../../lib/prices'
import { generalFaq, serviceContent } from '../../lib/serviceContent'
import { SERVICE_SLUGS } from '../../lib/services'

/**
 * One file holds the prices, the terms and the rule about revisions. The
 * figures below are made up for the test: none is on the site.
 */

const FILLED: Prices = {
  ...PRICES,
  logo:   { from: 1234, days: [10, 15] },
  naming: { from: 777, days: null },
}
const plain = (s: string | null) => s?.replace(/\u00a0/g, ' ') ?? null

test('a filled service starts with its figure, in every language', () => {
  const { logo } = FILLED
  expect(plain(priceSentence('ru', 'logo', logo))).toBe('Логотип в MAZE Studio стоит от 1 234 $.')
  expect(priceSentence('en', 'logo', logo)).toBe('A logo at MAZE Studio starts from $1,234.')
  expect(plain(priceSentence('uz', 'logo', logo))).toBe('MAZE Studioda logotip narxi 1 234 $ dan boshlanadi.')
  expect(termSentence('ru', logo)).toBe('Срок: 10–15 рабочих дней.')
  expect(termSentence('ru', { from: null, days: [2, 3] })).toBe('Срок: 2–3 рабочих дня.')
  expect(termSentence('ru', { from: null, days: [21, 21] })).toBe('Срок: 21 рабочий день.')
  expect(termSentence('en', logo)).toBe('Timeline: 10–15 working days.')
  expect(termSentence('uz', logo)).toBe('Muddati: 10–15 ish kuni.')

  for (const l of ['ru', 'en', 'uz']) {
    const before = serviceContent(l, 'logo', PRICES), after = serviceContent(l, 'logo', FILLED)
    const cost = priceSentence(l, 'logo', logo)!, term = termSentence(l, logo)!
    // The block, the first question and the structured data say the same.
    expect(after.pricing!.startsWith(cost)).toBe(true)
    expect(after.timeline!.startsWith(term)).toBe(true)
    expect(after.faq[0].a.startsWith(`${cost} ${term}`)).toBe(true)
    expect(after.priceFrom).toBe(1234)
    // The question about the price is answered once, not twice.
    expect(after.faq).toHaveLength(before.faq.length)
    expect(after.metaTitle).not.toBe(before.metaTitle)

    // Half of the figures: only that half is shown.
    const naming = serviceContent(l, 'naming', FILLED)
    expect(naming.pricing).toContain('777')
    expect(naming.timeline).toBe(serviceContent(l, 'naming', PRICES).timeline)
    expect(naming.faq).toHaveLength(serviceContent(l, 'naming', PRICES).faq.length + 1)
  }
})

test('an empty service names no figure, and the logo page has no empty block', () => {
  const empty = Object.fromEntries(Object.keys(PRICES).map((k) => [k, { from: null, days: null }])) as unknown as Prices
  for (const l of ['ru', 'en', 'uz']) {
    for (const s of SERVICE_SLUGS) {
      const c = serviceContent(l, s, empty)
      expect(c.priceFrom).toBeNull()
      expect(JSON.stringify([c.pricing, c.timeline, c.faq]), `${l} ${s}`).not.toMatch(/\d+\s?\$|\$\s?\d/)
    }
    expect(serviceContent(l, 'logo', empty).pricing).toBeNull()
    expect(serviceContent(l, 'logo', empty).timeline).toBeNull()
  }
})

test('the figures in the file are ones a client can be told', () => {
  for (const [slug, { from, days }] of Object.entries(PRICES)) {
    if (from !== null) expect(from, slug).toBeGreaterThan(0)
    if (days !== null) { expect(days[0], slug).toBeGreaterThan(0); expect(days[1], slug).toBeGreaterThanOrEqual(days[0]) }
  }
})

test('the rule about revisions is one, and it is put into the questions', async ({ request }) => {
  for (const [l, prefix] of [['en', ''], ['ru', '/ru'], ['uz', '/uz']] as const) {
    const rule = revisionsSentence(l, REVISIONS)
    expect(generalFaq(l).filter((f) => f.a.includes(rule))).toHaveLength(1)
    expect(generalFaq(l, 'unlimited').some((f) => f.a.includes(revisionsSentence(l, 'unlimited')))).toBe(true)
    expect(generalFaq(l, 3).some((f) => f.a.includes(revisionsSentence(l, 3)))).toBe(true)
    for (const path of [`${prefix}/services`, `${prefix}/services.md`]) {
      const text = await (await request.get(path)).text()
      expect(text, path).toContain(rule)
      expect(text, path).not.toContain('{revisions}')
    }
  }
  const llms = await (await request.get('/llms-full.txt')).text()
  expect(llms).not.toContain('{revisions}')
  expect(llms).toContain(revisionsSentence('en'))
})
