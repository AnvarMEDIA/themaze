import { test, expect } from '@playwright/test'
import { currentMonth } from '../../lib/finance/calendar'
import { createRecurring, listRecurring, listTransactions } from '../../lib/finance/data'
import { studioNow, todayStudio } from '../../lib/finance/date'
import { buildForecast } from '../../lib/finance/forecast'
import { periodFromParams, resolvePeriod } from '../../lib/finance/period'
import { postOccurrences } from '../../lib/finance/postRecurring'
import { dueDates } from '../../lib/finance/recurring'
import { buildSummary } from '../../lib/finance/stats'
import { openBooks } from '../../lib/finance/openBooks'
import { mfcNow } from '../../lib/mfc/period'
import { writeStore } from '../../lib/store'
import { useFinanceSandbox } from './financeSandbox'

/**
 * The books keep the studio's clock. The server runs in UTC, five hours
 * behind Tashkent: here it is 02:30 on 1 January there and still the evening
 * of 31 December for the server.
 */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')
const box = useFinanceSandbox()

const RealDate = Date
const NIGHT = '2026-12-31T21:30:00.000Z'

test.beforeEach(() => {
  const now = RealDate.parse(NIGHT)
  globalThis.Date = class extends RealDate {
    constructor(...args: unknown[]) {
      // @ts-expect-error — passed on as they came
      super(...(args.length ? args : [now]))
    }
    static now() { return now }
  } as DateConstructor
})
test.afterEach(() => { globalThis.Date = RealDate })

const rent = {
  title: 'Rent', type: 'expense' as const, amount: 500, currency: 'UZS' as const, clientId: null, projectId: null,
  method: 'bank' as const, category: '', note: '', interval: 'monthly' as const, startDate: '2027-01-01', endDate: '', active: true,
}

test('at half past two at night on the 1st, it is the 1st', async () => {
  expect(todayStudio()).toBe('2027-01-01')
  expect(studioNow().getHours()).toBe(12)
  expect(currentMonth()).toBe('2027-01')
  expect(resolvePeriod('month')).toMatchObject({ from: '2027-01-01', to: '2027-01-31' })
  expect(resolvePeriod('lastMonth')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
  expect(periodFromParams({ preset: 'year' })).toMatchObject({ from: '2027-01-01', to: '2027-12-31' })
  expect(periodFromParams({})).toMatchObject({ from: '2027-01-01' })
  expect(mfcNow(null).getFullYear()).toBe(2027)
  const settings = { baseCurrency: 'UZS' as const, rates: {}, autoRates: false, updatedAt: '' }
  expect(buildForecast([], [], [], settings, 2).months.map((m) => m.month)).toEqual(['2027-01', '2027-02'])

  const summary = buildSummary(await openBooks(new URLSearchParams()))
  expect(summary.period.from).toBe('2027-01-01')
  expect(summary.monthly.map((m) => m.month)).toEqual(Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`))
  expect(summary.generatedAt).toBe(NIGHT)
})

test('a payment due today is recorded the same night, and once', async () => {
  const rec = await createRecurring(rent)
  expect(dueDates(rec).dates).toEqual(['2027-01-01'])
  expect((await postOccurrences(rec.id, ['2027-01-01'])).created).toHaveLength(1)
  expect((await postOccurrences(rec.id, ['2027-01-01'])).created).toHaveLength(0)
  expect((await listTransactions()).map((t) => [t.date, t.amount, t.recurringId])).toEqual([['2027-01-01', 500, rec.id]])
  expect((await listRecurring())[0].nextDate).toBe('2027-02-01')
  expect(await postOccurrences('nobody', ['2027-01-01'])).toEqual({ found: false, created: [] })
})

test('when moving the schedule on fails, trying again does not pay twice', async () => {
  const rec = await createRecurring(rent)
  box.breakWrites('finance_recurring')
  await expect(postOccurrences(rec.id, ['2027-01-01'])).rejects.toThrow()
  expect(await listTransactions()).toHaveLength(1)

  box.repairWrites('finance_recurring')
  await writeStore('finance_recurring', [rec])
  expect((await postOccurrences(rec.id, ['2027-01-01'])).created).toHaveLength(0)
  expect(await listTransactions()).toHaveLength(1)
  expect((await listRecurring())[0].nextDate).toBe('2027-02-01')
})
