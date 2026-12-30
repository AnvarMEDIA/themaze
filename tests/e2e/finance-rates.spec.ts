import { test, expect } from '@playwright/test'
import { getCbuRatesForDates, getCbuRatesOn } from '../../lib/finance/cbuRates'
import { createTransaction, listTransactions, updateTransaction } from '../../lib/finance/data'
import { lockFor, locksFor } from '../../lib/finance/fxLock'
import { correctRates, lockOpenRows, reviewRates, unlockedOverview } from '../../lib/finance/fxReview'
import { createExpense, listExpenses } from '../../lib/mfc/data'
import { shiftDay, siteDay } from '../../lib/stats/time'
import { writeStore } from '../../lib/store'
import { useFinanceSandbox } from './financeSandbox'

/**
 * The rate a foreign-currency row is written down at: the bank's own, of the
 * row's own day, and never a guess. Made-up data in a temporary folder; the
 * bank is answered for by the test.
 */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')
const box = useFinanceSandbox()

const auto = { baseCurrency: 'UZS', rates: { USD: 10_000 }, autoRates: true, updatedAt: '' }
const usd = (date: string, extra: object = {}) => ({
  type: 'income' as const, projectId: null, clientId: null, amount: 100, currency: 'USD' as const,
  date, method: 'bank' as const, category: '', note: '', ...extra,
})
const FAR = () => Date.now() + 60_000

test('the day asked about comes first, whatever earlier days are known', async () => {
  box.bank = { '2026-12-22': { published: '2026-12-22', usd: 12_000 }, '2026-12-29': { published: '2026-12-29', usd: 13_000 } }
  expect((await getCbuRatesOn('2026-12-22'))?.rates.USD).toBe(12_000)
  // The mistake this replaces: the 22nd, being known, answered for the 29th.
  expect(await getCbuRatesOn('2026-12-29')).toEqual({ rates: { USD: 13_000 }, date: '2026-12-29' })
})

test('a day without a rate takes the last one before it, and says which day it is from', async () => {
  box.bank = { '2026-11-15': 'empty', '2026-11-14': 'empty', '2026-11-13': { published: '2026-11-13', usd: 12_500 } }
  expect(await getCbuRatesOn('2026-11-15')).toEqual({ rates: { USD: 12_500 }, date: '2026-11-13' })
  // The bank may answer about a Sunday with Friday's rates: the date on them counts.
  box.bank['2026-11-22'] = { published: '2026-11-20', usd: 12_600 }
  expect(await getCbuRatesOn('2026-11-22')).toEqual({ rates: { USD: 12_600 }, date: '2026-11-20' })
})

test('no answer from the bank is no rate, not an earlier one', async () => {
  box.bank = { '2026-12-22': { published: '2026-12-22', usd: 12_000 }, '2026-12-23': 'down' }
  await getCbuRatesOn('2026-12-22')
  expect(await getCbuRatesOn('2026-12-23')).toBeNull()
})

test('a date that does not exist, or has not come, has no rate', async () => {
  const today = siteDay()
  const tomorrow = shiftDay(today, 1)
  box.bank = { [tomorrow]: { published: today, usd: 13_000 }, [today]: { published: today, usd: 13_000 } }
  expect(await getCbuRatesOn('2026-02-31')).toBeNull()
  expect(await getCbuRatesOn(tomorrow)).toBeNull()
  // Unless the bank has already dated it.
  box.bank[shiftDay(today, 2)] = { published: shiftDay(today, 2), usd: 13_100 }
  expect((await getCbuRatesOn(shiftDay(today, 2)))?.rates.USD).toBe(13_100)
})

test('a settled day is asked about once; one asked about too early is asked again', async () => {
  box.bank = { '2026-10-05': { published: '2026-10-05', usd: 12_100 } }
  await getCbuRatesOn('2026-10-05')
  await getCbuRatesOn('2026-10-05')
  expect(box.asked).toEqual(['2026-10-05'])

  // "Nothing for the 6th", said on the 6th and more than an hour ago.
  await writeStore('finance_cbu_archive', {
    '2026-10-06': { rates: {}, published: null, fetchedAt: '2026-10-06T03:00:00Z' },
  })
  box.bank['2026-10-06'] = { published: '2026-10-06', usd: 12_200 }
  expect((await getCbuRatesOn('2026-10-06'))?.rates.USD).toBe(12_200)
})

test('many dates are asked about together, and the time given is kept to', async () => {
  for (let i = 1; i <= 9; i++) box.bank[`2026-09-0${i}`] = { published: `2026-09-0${i}`, usd: 12_000 + i }
  const rates = await getCbuRatesForDates(Object.keys(box.bank))
  expect([...rates.values()].map((r) => r?.rates.USD)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => 12_000 + i))
  expect((await getCbuRatesForDates(['2026-09-01'], Date.now() - 1)).has('2026-09-01')).toBe(false)
})

test('with the bank silent a row stays open: the rate from settings does not go on it', async () => {
  await writeStore('finance_settings', auto)
  expect(await lockFor({ currency: 'USD', date: '2026-12-29' })).toBeNull()

  await writeStore('finance_settings', { ...auto, autoRates: false })
  expect(await lockFor({ currency: 'USD', date: '2026-12-29' }))
    .toEqual({ fxRate: 10_000, fxBase: 'UZS', fxDate: '2026-12-29', fxSource: 'manual' })
  expect(await lockFor({ currency: 'UZS', date: '2026-12-29' })).toBeNull()
})

test('each date in a batch gets its own rate', async () => {
  await writeStore('finance_settings', auto)
  box.bank = { '2026-10-01': { published: '2026-10-01', usd: 12_000 }, '2026-11-01': { published: '2026-11-01', usd: 12_400 } }
  const locks = await locksFor([
    { currency: 'USD', date: '2026-10-01' }, { currency: 'USD', date: '2026-11-01' }, { currency: 'UZS', date: '2026-11-01' },
  ])
  expect(locks.map((l) => l?.fxRate ?? null)).toEqual([12_000, 12_400, null])
})

test('settling covers both ledgers, and leaves what the bank did not answer about', async () => {
  await writeStore('finance_settings', auto)
  box.bank = { '2026-10-01': { published: '2026-10-01', usd: 12_000 } }
  await createTransaction(usd('2026-10-01'))
  await createTransaction(usd('2026-10-20'))
  await createExpense({ categoryId: null, amount: 20, currency: 'USD', date: '2026-10-01', note: 'такси', method: 'card' })

  expect(await unlockedOverview()).toMatchObject({ total: 3, ledgers: { finance: 2, mfc: 1 } })
  expect(await lockOpenRows(FAR())).toEqual({ locked: 2, unavailableDates: ['2026-10-20'], remaining: 0 })
  expect((await listExpenses())[0]).toMatchObject({ fxRate: 12_000, fxDate: '2026-10-01', fxSource: 'cbu' })
  expect((await unlockedOverview()).total).toBe(1)
})

test('the review lists the rows with another day\'s rate and changes nothing', async () => {
  await writeStore('finance_settings', auto)
  box.bank = {
    '2026-12-29': { published: '2026-12-29', usd: 13_000 },
    '2026-11-15': 'empty', '2026-11-14': 'empty', '2026-11-13': { published: '2026-11-13', usd: 12_500 },
  }
  const stale = await createTransaction(usd('2026-12-29', { fxRate: 12_000, fxBase: 'UZS', fxDate: '2026-12-22', fxSource: 'cbu', category: 'Логотип' }))
  const sunday = await createTransaction(usd('2026-11-15', { fxRate: 12_500, fxBase: 'UZS', fxDate: '2026-11-13', fxSource: 'cbu' }))
  const typed = await createExpense({
    categoryId: null, amount: 10, currency: 'USD', date: '2026-12-29', note: 'кафе', method: 'card',
    fxRate: 10_000, fxBase: 'UZS', fxDate: '2026-12-29', fxSource: 'manual',
  })
  await createTransaction(usd('2026-12-29', { fxRate: 13_000, fxBase: 'UZS', fxDate: '2026-12-29', fxSource: 'cbu' }))
  const before = [box.stored('finance_transactions'), box.stored('mfc_expenses')]

  const review = await reviewRates(FAR())
  expect(review).toMatchObject({ checked: 3, unanswered: 0, remaining: 0 })
  expect(review.problems.map((p) => [p.id, p.reason, p.was.value, p.now.value])).toEqual([
    [stale.id, 'stale', 1_200_000, 1_300_000],
    [typed.id, 'settings', 100_000, 130_000],
  ])
  expect(review.problems.some((p) => p.id === sunday.id), 'Friday\'s rate is right for a Sunday').toBe(false)
  expect([box.stored('finance_transactions'), box.stored('mfc_expenses')]).toEqual(before)
})

test('only the rows chosen are corrected, after a copy, and at the bank\'s rate', async () => {
  await writeStore('finance_settings', auto)
  box.bank = { '2026-12-29': { published: '2026-12-29', usd: 13_000 } }
  const wrong = { fxRate: 12_000, fxBase: 'UZS', fxDate: '2026-12-22', fxSource: 'cbu' }
  const a = await createTransaction(usd('2026-12-29', wrong))
  const b = await createTransaction(usd('2026-12-29', wrong))
  let copies = 0
  const copy = async () => { copies += 1; expect((await listTransactions())[0].fxRate).toBe(12_000) }

  expect(await correctRates([`finance:${a.id}`, 'finance:gone'], FAR(), copy)).toEqual({ corrected: 1, missed: 1 })
  expect(copies).toBe(1)
  const rows = new Map((await listTransactions()).map((t) => [t.id, t]))
  expect(rows.get(a.id)).toMatchObject({ fxRate: 13_000, fxDate: '2026-12-29', amount: 100 })
  expect(rows.get(b.id)).toMatchObject(wrong)

  // Nothing wrong any more: no copy, no write.
  await updateTransaction(b.id, { currency: 'UZS' })
  expect(await correctRates([`finance:${a.id}`], FAR(), copy)).toEqual({ corrected: 0, missed: 1 })
  expect(copies).toBe(1)
})
