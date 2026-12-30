import { test, expect } from '@playwright/test'
import { buildMonthLedger } from '../../lib/finance/calendar'
import { buildClientSummary } from '../../lib/finance/clientSummary'
import { rangeLabel } from '../../lib/finance/date'
import { buildForecast } from '../../lib/finance/forecast'
import { previousPeriod, resolvePeriod } from '../../lib/finance/period'
import { projectRollup } from '../../lib/finance/rollup'
import type {
  FinanceClient, FinanceProject, FinanceRecurring, FinanceSettings, FinanceTransaction,
} from '../../lib/finance/types'
import { buildMfcSummary } from '../../lib/mfc/summary'
import type { MfcExpense } from '../../lib/mfc/types'

/** What the finance screens add up to. Pure arithmetic over made-up rows: no store, no network. */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')

const settings: FinanceSettings = { baseCurrency: 'UZS', rates: { USD: 12_700 }, autoRates: false, updatedAt: '' }
const at = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
const noon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12)

let n = 0
const project = (over: Partial<FinanceProject> = {}): FinanceProject => ({
  id: `p${++n}`, title: 'Work', clientId: 'c1', amount: 1000, currency: 'USD', status: 'active',
  startDate: '2026-01-10', endDate: '2026-12-20', description: '', ...at, ...over,
})
const txn = (over: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: `t${++n}`, type: 'income', projectId: null, clientId: null, amount: 1000, currency: 'UZS',
  date: '2026-12-01', method: 'bank', category: '', note: '', ...at, ...over,
})
const series = (over: Partial<FinanceRecurring> = {}): FinanceRecurring => ({
  id: `r${++n}`, title: 'Rent', type: 'expense', amount: 500, currency: 'UZS', clientId: null, projectId: null,
  method: 'bank', category: '', note: '', interval: 'monthly', startDate: '2026-12-30', endDate: '',
  nextDate: '2026-12-30', active: true, ...at, ...over,
})
const client: FinanceClient = { id: 'c1', name: 'Someone', company: '', email: '', phone: '', notes: '', status: 'active', ...at }

const forecast = (txns: FinanceTransaction[], recurring: FinanceRecurring[], months: number, now: Date) =>
  buildForecast([], txns, recurring, settings, months, now)

test('the calendar owes what the project owes, whatever the dollar has done since', () => {
  const p = project()
  const paid = txn({ projectId: p.id, currency: 'USD', amount: 1000, fxRate: 11_947, fxBase: 'UZS', fxDate: '2026-02-01' })
  const ledger = (txns: FinanceTransaction[]) => buildMonthLedger('2026-12', txns, [p], [client], [], settings)
  expect(ledger([paid]).deadlines[0].outstanding).toBe(0)
  expect(ledger([{ ...paid, amount: 400 }]).deadlines[0].outstanding).toBe(600)
  expect(ledger([{ ...paid, amount: 400 }]).deadlines[0].outstanding)
    .toBe(projectRollup(p, [{ ...paid, amount: 400 }], settings).owed)
})

test('a payment converted to the last tiyin leaves no debt behind', () => {
  const p = project({ amount: 333.33 })
  const paid = [0, 1, 2].map(() => txn({ projectId: p.id, amount: 111.11 * 12_700, fxRate: 1, fxBase: 'UZS' }))
  expect(projectRollup(p, paid, settings)).toMatchObject({ outstanding: 0, owed: 0 })
})

test('the forecast keeps what is due on the last days of its last month', () => {
  for (const day of ['29', '30', '31']) {
    const start = `2026-12-${day}`
    const { months } = forecast([], [series({ startDate: start, nextDate: start })], 6, noon(2026, 12, 5))
    expect(months.map((m) => [m.month, m.scheduledOut])).toEqual(
      ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'].map((m) => [m, 500]),
    )
  }
})

test('a schedule left alone for a year still reaches the end of a two-year forecast', () => {
  const late = series({ startDate: '2025-12-10', nextDate: '2025-12-10' })
  const { months } = forecast([], [late], 24, noon(2026, 12, 5))
  // Twelve months behind, all expected now, and this month's own.
  expect(months[0].scheduledOut).toBe(500 * 13)
  expect(months[23].scheduledOut).toBe(500)
  // And the calendar shows it as far ahead.
  expect(buildMonthLedger('2029-06', [], [], [], [late], settings).schedule).toHaveLength(1)
})

test('other spending is averaged over the months the books cover', () => {
  const spent = (date: string, amount: number) => txn({ type: 'expense', date, amount })
  const first = noon(2026, 12, 1)
  expect(forecast([spent('2026-11-10', 900)], [], 3, first).runRate).toEqual({ months: 1, monthlyAverage: 900, hasHistory: true })
  expect(forecast([spent('2026-10-10', 300), spent('2026-11-10', 900)], [], 3, first).runRate)
    .toEqual({ months: 2, monthlyAverage: 600, hasHistory: true })
  // A quiet month inside the books is a month of spending nothing, and counts.
  expect(forecast([spent('2026-01-10', 5), spent('2026-11-10', 900)], [], 3, first).runRate)
    .toEqual({ months: 3, monthlyAverage: 300, hasHistory: true })
  expect(forecast([spent('2026-12-01', 900)], [], 3, first).runRate).toEqual({ months: 0, monthlyAverage: 0, hasHistory: false })
})

test('this month is charged only for the days it has left', () => {
  const rows = [txn({ type: 'expense', date: '2026-11-10', amount: 3100 })]
  const estimated = (day: number) => forecast(rows, [], 2, noon(2026, 12, day)).months.map((m) => Math.round(m.estimatedOut))
  expect(estimated(1)).toEqual([3100, 3100])
  expect(estimated(22)).toEqual([1000, 3100])
  expect(estimated(31)).toEqual([100, 3100])
})

test('a period still under way is compared with the same days of the one before', () => {
  const back = (preset: 'month' | 'lastMonth' | 'quarter' | 'year' | 'last12', y: number, m: number, d: number) => {
    const today = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const p = previousPeriod(resolvePeriod(preset, noon(y, m, d)), today)
    return p && [p.from, p.to, p.partial]
  }
  expect(back('month', 2026, 12, 15)).toEqual(['2026-11-01', '2026-11-15', true])
  expect(back('month', 2026, 12, 31)).toEqual(['2026-11-01', '2026-11-30', false])
  // A longer month than the one before it has no 30 February to stop at.
  expect(back('month', 2026, 3, 30)).toEqual(['2026-02-01', '2026-02-28', true])
  expect(back('month', 2027, 1, 9)).toEqual(['2026-12-01', '2026-12-09', true])
  expect(back('lastMonth', 2026, 12, 15)).toEqual(['2026-10-01', '2026-10-31', false])
  expect(back('quarter', 2026, 11, 15)).toEqual(['2026-07-01', '2026-08-15', true])
  expect(back('year', 2026, 12, 30)).toEqual(['2025-01-01', '2025-12-30', true])
  expect(back('last12', 2026, 12, 30)).toEqual(['2025-01-01', '2025-12-30', true])

  const custom = (from: string, to: string) => previousPeriod({ from, to, preset: 'custom' }, '2026-12-15')
  expect(custom('2026-12-11', '2026-12-20')).toEqual({ from: '2026-12-01', to: '2026-12-05', preset: 'custom', partial: true })
  expect(custom('2026-12-01', '2026-12-10')).toEqual({ from: '2026-11-21', to: '2026-11-30', preset: 'custom', partial: false })
  expect(custom('', '2026-12-10')).toBeNull()
  expect(previousPeriod(resolvePeriod('all', noon(2026, 12, 15)), '2026-12-15')).toBeNull()
})

test('personal spending is compared the same way', () => {
  const spent = (date: string, amount: number): MfcExpense => ({
    id: `e${++n}`, categoryId: null, amount, currency: 'UZS', date, note: '', method: 'card', ...at,
  })
  const rows = [spent('2026-11-05', 100), spent('2026-11-25', 900), spent('2026-12-05', 150)]
  const now = noon(2026, 12, 10)
  const { previous, total } = buildMfcSummary(rows, [], settings, resolvePeriod('month', now), now)
  expect(total).toBe(150)
  expect(previous).toEqual({ from: '2026-11-01', to: '2026-11-10', partial: true, total: 100 })
})

test('the days compared are written the way people write them', () => {
  // Which space goes where is the browser's business.
  const label = (from: string, to: string) => rangeLabel(from, to, 'ru-RU', '2026-12-30').replace(/\s/g, ' ')
  expect(label('2026-11-01', '2026-11-15')).toBe('1–15 нояб.')
  expect(label('2025-01-01', '2025-12-30')).toBe('1 янв. – 30 дек. 2025 г.')
})

test('a client was billed for agreed work, not for leads or cancelled jobs', () => {
  const all = (['lead', 'active', 'completed', 'cancelled'] as const).map((status) => project({ status, currency: 'UZS', amount: 100 }))
  const { totals } = buildClientSummary(client, all, [], settings, noon(2026, 12, 15))
  expect(totals).toMatchObject({ billed: 200, outstanding: 200, projects: 4, activeProjects: 1 })
})
