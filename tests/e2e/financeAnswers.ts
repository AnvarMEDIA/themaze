import { writeStore } from '../../lib/store'
import { monthIn } from '../../lib/finance/books'
import { openBooks } from '../../lib/finance/openBooks'
import { buildSummary } from '../../lib/finance/stats'
import { buildMonthLedger } from '../../lib/finance/calendar'
import { buildProfitability } from '../../lib/finance/profitability'
import { buildExpenseBreakdown } from '../../lib/finance/expenseBreakdown'
import { buildForecast } from '../../lib/finance/forecast'
import { buildClientSummary } from '../../lib/finance/clientSummary'
import { getFinanceSettings } from '../../lib/finance/settings'
import { unlockedOverview } from '../../lib/finance/fxReview'
import { todayStudio } from '../../lib/finance/date'
import type { FinanceClient, FinanceProject, FinanceRecurring, FinanceTransaction } from '../../lib/finance/types'
import { listCategories, listExpenses } from '../../lib/mfc/data'
import { buildMfcSummary } from '../../lib/mfc/summary'
import { mfcNow, mfcPeriodFromParams } from '../../lib/mfc/period'
import type { MfcExpense } from '../../lib/mfc/types'

/**
 * Made-up books for the tests that open the Finance and MFC screens, and the
 * answers the real code gives about them. The amounts and the names are as
 * long as they get: a phone screen is where that shows. Use inside
 * useFinanceSandbox: it is written into that sandbox's own folder.
 */

const at = '2026-01-01T00:00:00.000Z'
const stamps = { createdAt: at, updatedAt: at }

/** The `day`-th of a month, `back` months before the current one. */
export function dayOf(back: number, day: number): string {
  const [y, m] = todayStudio().split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 - back, day)).toISOString().slice(0, 10)
}

/**
 * The books in use, as new as can be, and an archived year: its months end
 * with a December that is over, so what it shows is the same on any day.
 */
export async function writeBooks() {
  const today = todayStudio()
  const client = (id: string, name: string): FinanceClient => ({ id, name, company: '', email: '', phone: '', notes: '', status: 'active', ...stamps })
  const project = (id: string, title: string, clientId: string, amount: number): FinanceProject => ({
    id, title, clientId, amount, currency: 'UZS', status: 'active', startDate: dayOf(0, 1), endDate: dayOf(-1, 20), description: '', ...stamps,
  })
  const row = (id: string, more: Partial<FinanceTransaction>): FinanceTransaction => ({
    id, type: 'income', projectId: null, clientId: null, amount: 1000, currency: 'UZS', date: today, method: 'bank', category: '', note: '', ...stamps, ...more,
  })
  const series = (id: string, title: string, more: Partial<FinanceRecurring>): FinanceRecurring => ({
    id, title, type: 'expense', amount: 23_456_789, currency: 'UZS', clientId: null, projectId: null, method: 'bank', category: '', note: '',
    interval: 'monthly', startDate: dayOf(3, 5), nextDate: dayOf(-1, 5), endDate: '', active: true, ...stamps, ...more,
  })
  await writeStore('finance_settings', { baseCurrency: 'UZS', rates: { USD: 12_500 }, autoRates: false })
  await writeStore('finance_clients', [
    client('c1', 'Ромашка'),
    client('c2', 'Общество с ограниченной ответственностью «Научно-производственное объединение Ромашка»'),
  ])
  await writeStore('finance_projects', [
    project('p1', 'Фирменный стиль, упаковка и сайт для сети магазинов', 'c1', 2_345_678_900),
    project('p2', 'Логотип', 'c2', 45_000_000),
    { ...project('p0', 'Фирменный стиль, упаковка и сайт для сети магазинов', 'c1', 2_345_678_900), startDate: '2026-09-01', endDate: '2026-12-20' },
  ])
  await writeStore('finance_transactions', [
    row('i0', { projectId: 'p1', clientId: 'c1', amount: 234_567_890, category: 'Оплата по договору', note: 'второй платёж из трёх, остаток после сдачи' }),
    ...[0, 1, 2, 3].map((back) => row(`a${back}`, { projectId: 'p0', clientId: 'c1', amount: 234_567_890 + back * 1_000_000, date: `2026-${12 - back < 10 ? '0' : ''}${12 - back}-10`, category: 'Оплата по договору' })),
    row('a4', { type: 'expense', expenseKind: 'contractor', payee: 'Иллюстратор с очень длинным именем', amount: 123_456_789, projectId: 'p0', date: '2026-12-11' }),
    row('e1', { type: 'expense', expenseKind: 'contractor', payee: 'Иллюстратор с очень длинным именем', amount: 123_456_789, projectId: 'p1' }),
    row('e2', { type: 'expense', expenseKind: 'subscriptions', payee: 'Подписки', amount: 12_345_678 }),
    row('e3', { type: 'expense', category: 'Прочее', amount: 1_234_567 }),
  ])
  await writeStore('finance_recurring', [
    series('r1', 'Аренда мастерской на проспекте', {}),
    series('r2', 'Обслуживание сайта', { type: 'income', clientId: 'c2', amount: 5_000_000 }),
  ])
  const cats = await listCategories()
  await writeStore('mfc_expenses', cats.slice(0, 10).map((c, i): MfcExpense => ({
    id: `x${i}`, categoryId: c.id, amount: 12_345_678 - i * 1_000_000, currency: 'UZS', date: i % 2 ? dayOf(0, 1) : today,
    note: i ? '' : 'продукты на неделю и ещё на праздники', method: 'card', ...stamps,
  })))
}

/** What the server answers at `url` about the books above. */
export async function answerAbout(url: URL): Promise<unknown> {
  const path = url.pathname.replace('/api/finance/', '')
  const q = url.searchParams
  const asked = { preset: q.get('preset'), from: q.get('from'), to: q.get('to') }
  const opened = await openBooks(q)
  const { clients, projects, txns, recurring, settings, books, now, period } = opened
  const client = /^clients\/(\w+)\/summary$/.exec(path)
  if (client) return buildClientSummary(clients.find((c) => c.id === client[1])!, projects, txns, settings, now, books.from)
  switch (path) {
    case 'status':        return { passwordSet: true, unlocked: false }
    case 'clients':       return clients
    case 'projects':      return projects
    case 'transactions':  return txns
    case 'recurring':     return recurring
    case 'summary':       return buildSummary(opened)
    case 'calendar':      return buildMonthLedger(monthIn(q.get('month')!, books), txns, projects, clients, recurring, settings)
    case 'profitability': return buildProfitability(projects, txns, clients, settings, period)
    case 'expenses':      return buildExpenseBreakdown(txns, settings, period)
    case 'forecast':      return buildForecast(projects, txns, recurring, settings, Number(q.get('months')), now, books.from)
    case 'fx/backfill':   return unlockedOverview()
    case 'backup/copies': return { lastNightly: null, copies: [] }
    case 'settings': {
      const { baseCurrency, autoRates, rates } = await getFinanceSettings()
      return { baseCurrency, autoRates, rates, effectiveRates: settings.rates, ratesSource: settings.ratesSource, ratesUpdatedAt: settings.ratesUpdatedAt }
    }
    case 'mfc/categories': return listCategories()
    case 'mfc/expenses':   return (await listExpenses()).filter((e) => e.date >= (q.get('from') ?? '') && e.date <= (q.get('to') ?? '9'))
    case 'mfc/ledger':     return { expenses: await listExpenses(), categories: await listCategories(), baseCurrency: settings.baseCurrency, rates: settings.rates }
    case 'mfc/summary':    return buildMfcSummary(await listExpenses(), await listCategories(), settings, mfcPeriodFromParams(asked), mfcNow(q.get('today')))
    case 'mfc/telegram/setup': return {
      hasToken: true, linked: false, linkedAt: null, lastMessageAt: null, timeZone: 'Asia/Tashkent', todayThere: todayStudio(), pendingCode: null,
      webhook: { expected: '', registered: false, url: '', pending: 0, lastError: '' },
    }
    default: throw new Error(`no made-up answer for ${path}`)
  }
}
