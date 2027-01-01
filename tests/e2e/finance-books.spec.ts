import { test, expect, type Page } from '@playwright/test'
import { archiveOf, booksOf, CURRENT, inBooks, isSealed, projectDay } from '../../lib/finance/books'
import {
  createClient, createProject, createRecurring, createTransaction, getTransaction, listProjects, listTransactions,
} from '../../lib/finance/data'
import { buildForecast } from '../../lib/finance/forecast'
import { archivedClient, keepUnseenLink, openBooks, sealedAnswer } from '../../lib/finance/openBooks'
import { buildProfitability } from '../../lib/finance/profitability'
import { projectRollup } from '../../lib/finance/rollup'
import { buildSummary } from '../../lib/finance/stats'
import { updateStore } from '../../lib/store'
import { answerAbout, writeBooks } from './financeAnswers'
import { useFinanceSandbox } from './financeSandbox'
import { SIGNED_IN, signIn } from './financeSession'

/** A closed year is an archive, and the books after it start from zero. Made-up data in a temporary folder. */

useFinanceSandbox()

const OLD = '2026-06-01T08:00:00.000Z'
const books = (query = '') => openBooks(new URLSearchParams(query))

const payment = (over: Partial<Parameters<typeof createTransaction>[0]> = {}) => createTransaction({
  type: 'income', projectId: null, clientId: null, amount: 100, currency: 'UZS', date: '2026-11-10', method: 'bank', category: '', note: '', ...over,
})
const work = (over: Partial<Parameters<typeof createProject>[0]> = {}) => createProject({
  title: 'Work', clientId: null, amount: 1000, currency: 'UZS', status: 'active', startDate: '2026-10-01', endDate: '2026-12-20', description: '', ...over,
})
/** As if all there is so far had been written down in June 2026. */
async function longAgo() {
  for (const key of ['finance_clients', 'finance_projects', 'finance_transactions']) {
    await updateStore<object[]>(key, [], (rows) => rows.map((r) => ({ ...r, createdAt: OLD })))
  }
}

test.describe('figures', () => {
  test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')

  test('a record is in the books of its own day', () => {
    expect([booksOf('2025-03-01').year, booksOf('2026-12-31').year, booksOf('2027-01-01').year]).toEqual([2026, 2026, null])
    expect([archiveOf('2026')?.to, archiveOf('2027'), archiveOf('x'), archiveOf(null)]).toEqual(['2026-12-31', null, null, null])
    // Without a start, the day it was written down: the studio's, five hours ahead of the server's.
    expect(projectDay({ startDate: '', createdAt: '2026-12-31T20:00:00.000Z' })).toBe('2027-01-01')
    expect(isSealed('2026-12-31', OLD)).toBe(true)
    expect(isSealed('2026-12-31', '2027-01-05T08:00:00.000Z')).toBe(false)
    expect(isSealed('2027-02-01', OLD)).toBe(false)
  })

  test('the new year starts from zero, debts included; the old one is in the archive as it ended', async () => {
    const client = await createClient({ name: 'Someone', company: '', email: '', phone: '', notes: '', status: 'active' })
    const project = await work({ clientId: client.id })
    await payment({ projectId: project.id, clientId: client.id, amount: 400 })
    await payment({ type: 'expense', amount: 150, category: 'Taxi' })
    await payment({ date: '2025-12-30', amount: 70 })
    await createRecurring({
      title: 'Rent', type: 'expense', amount: 5, currency: 'UZS', clientId: null, projectId: project.id, method: 'bank',
      category: '', note: '', interval: 'monthly', startDate: '2026-01-05', endDate: '', active: true,
    })
    await longAgo()

    for (const preset of ['month', 'year', 'all', 'last12', 'lastMonth']) {
      const now = buildSummary(await books(`preset=${preset}`))
      expect(now.kpis, preset).toMatchObject({ revenue: 0, expense: 0, profit: 0, revenueAllTime: 0, outstanding: 0, overdue: 0, activeProjects: 0, totalClients: 1 })
      expect([now.totalTransactions, now.previous, now.overdueProjects.length, now.recentTransactions.length], preset).toEqual([0, null, 0, 0])
      expect(now.monthly.every((m) => m.month >= '2027-01' && m.income === 0 && m.expense === 0), preset).toBe(true)
      expect(now.period.from >= '2027-01-01', preset).toBe(true)
    }
    const open = await books()
    expect(open.projects).toEqual([])
    // What is paid every month goes on, without the job of the closed year.
    expect(open.recurring).toMatchObject([{ title: 'Rent', projectId: null }])
    // What was due in the old year is not a cost of the new one, and the old spending is no guide to it.
    const first = buildForecast(open.projects, open.txns, open.recurring, open.settings, 3, new Date(2027, 0, 10, 12), open.books.from)
    expect(first.months.map((m) => m.scheduledOut)).toEqual([5, 5, 5])
    expect(first.runRate.hasHistory).toBe(false)

    const was = buildSummary(await books('books=2026&preset=year'))
    expect(was.kpis).toMatchObject({ revenue: 400, expense: 150, profit: 250, revenueAllTime: 470, outstanding: 600, overdue: 600, activeProjects: 1, totalClients: 1 })
    expect(was.period).toMatchObject({ from: '2026-01-01', to: '2026-12-31' })
    expect(was.previous).toMatchObject({ from: '2025-01-01', to: '2025-12-31', revenue: 70 })
    expect(was.overdueProjects).toMatchObject([{ daysLate: 11 }])
    expect(was.monthly.map((m) => m.month)).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`))
    expect(was.dueRecurring).toEqual([])
    expect((await books('books=2026&preset=all')).period).toMatchObject({ from: '', to: '2026-12-31' })
  })

  test('an old debt paid in the new year is its income, and the archive stays as it was', async () => {
    const project = await work()
    await payment({ projectId: project.id, amount: 400 })
    await longAgo()
    const before = buildSummary(await books('books=2026'))
    await payment({ projectId: project.id, amount: 600, date: '2027-01-15' })
    expect(buildSummary(await books('books=2026')).kpis).toEqual(before.kpis)

    const open = await books('from=2027-01-01&to=2027-12-31')
    expect(buildSummary(open).kpis).toMatchObject({ revenue: 600, outstanding: 0 })
    // What it was paid for is still told by name.
    expect(buildSummary(open).recentTransactions).toMatchObject([{ projectId: null, project: 'Work', client: '' }])
    expect(await getTransaction(open.txns[0].id)).not.toHaveProperty('otherProject')
    // The job is not in these books, and its money is not lost from the report.
    const report = buildProfitability(open.projects, open.txns, open.clients, open.settings, open.period, open.now)
    expect(report.totals).toMatchObject({ received: 0, otherIncome: 600, netProfit: 600 })
  })

  test('a prepayment taken in December counts for a job that starts in January', async () => {
    const project = await work({ startDate: '2027-01-10', endDate: '2027-03-01' })
    await payment({ projectId: project.id, amount: 300, date: '2026-12-28' })
    const open = await books()
    expect(open.txns).toEqual([])
    expect(projectRollup(open.projects[0], open.txns, open.settings)).toMatchObject({ received: 300, owed: 700 })
    expect(buildSummary(open).kpis).toMatchObject({ revenue: 0, revenueAllTime: 0, outstanding: 700 })
    const archive = await books('books=2026')
    expect(archive.projects).toEqual([])
    expect(buildSummary(archive).kpis.revenueAllTime).toBe(300)
    // Worked out on reading, never written down.
    expect(await listProjects()).toEqual([expect.not.objectContaining({ carried: expect.anything() })])
  })

  test('what a closed year had is not changed or deleted; a late entry still can be', async () => {
    const closed = sealedAnswer('2026-11-10', OLD)
    expect(closed?.status).toBe(409)
    expect(await closed?.json()).toEqual({ error: 'year_closed' })
    expect(sealedAnswer('2026-11-10', '2027-01-03T08:00:00.000Z')).toBeNull()
    expect(sealedAnswer('2027-01-03', OLD)).toBeNull()
  })

  test('a client the archive has something about is not deleted', async () => {
    const [a, b, c] = await Promise.all(['A', 'B', 'C'].map((name) => createClient({ name, company: '', email: '', phone: '', notes: '', status: 'active' })))
    await payment({ clientId: a.id })
    await work({ clientId: b.id })
    await payment({ clientId: c.id, date: '2027-01-02' })
    expect([await archivedClient(a.id), await archivedClient(b.id), await archivedClient(c.id)]).toEqual([2026, 2026, null])
  })

  test('an edit does not cut a link the screen could not show', async () => {
    const [old, current] = [await work(), await work({ startDate: '2027-01-02' })]
    const tx = await payment({ projectId: old.id, date: '2027-01-15' })
    expect(await keepUnseenLink({ projectId: null, note: 'x' }, tx, tx.date)).toEqual({ projectId: old.id, note: 'x' })
    // One that is on the screen goes when it is taken off, and a new one is taken as it is.
    expect(await keepUnseenLink({ projectId: null }, { projectId: current.id }, tx.date)).toEqual({ projectId: null })
    expect(await keepUnseenLink({ projectId: current.id }, tx, tx.date)).toEqual({ projectId: current.id })
    expect(await keepUnseenLink({ note: 'x' } as { projectId?: null }, tx, tx.date)).toEqual({ note: 'x' })
    expect((await getTransaction(tx.id))?.projectId).toBe(old.id)
  })

  test('between them the books hold every record once', async () => {
    await writeBooks()
    const all = { txns: await listTransactions(), projects: await listProjects() }
    const [now, was] = [inBooks(all, CURRENT), inBooks(all, archiveOf('2026')!)]
    expect([...now.txns, ...was.txns].map((t) => t.id).sort()).toEqual(all.txns.map((t) => t.id).sort())
    expect([...now.projects, ...was.projects].map((p) => p.id).sort()).toEqual(all.projects.map((p) => p.id).sort())
  })
})

test.describe('screens', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  test.beforeEach(writeBooks)

  async function open(page: Page, path: string) {
    const changed: Array<[string, unknown]> = []
    await signIn(page)
    await page.route('**/api/finance/**', async (route) => {
      const url = new URL(route.request().url())
      if (route.request().method() === 'GET') return route.fulfill({ json: await answerAbout(url) })
      changed.push([`${route.request().method()} ${url.pathname}`, route.request().postDataJSON()])
      return route.fulfill({ json: { id: 'new' } })
    })
    await page.goto(path)
    return changed
  }
  const years = (page: Page) => page.getByRole('navigation', { name: 'Учёт по годам' })

  test('from the new year to the archive and back, on the same screen', async ({ page }) => {
    await open(page, '/admin/finance/transactions')
    const main = page.locator('main')
    await expect(main.getByText('Показано 4 из 4')).toBeVisible()
    await expect(main.getByRole('button', { name: 'Внести' })).toBeVisible()

    await years(page).getByRole('link', { name: 'Архив 2026' }).click()
    await expect(page).toHaveURL(/\/admin\/finance\/archive\/2026\/transactions$/)
    await expect(main.getByText('Показано 5 из 5')).toBeVisible()
    await expect(main.getByText('2026 год закрыт')).toBeVisible()
    await expect(main.getByRole('button', { name: /Внести|Изменить|Удалить|Разобрать/ })).toHaveCount(0)
    await main.locator('tbody tr').first().click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await main.getByRole('button', { name: '4 кв.' }).click()
    await expect(main.getByText('Показано 4 из 5')).toBeVisible()
    await expect(main.getByRole('link', { name: /CSV|Выгруз|Экспорт/ })).toHaveAttribute('href', /from=2026-10-01&to=2026-12-31.*&books=2026$/)

    await years(page).getByRole('link', { name: /^2027/ }).click()
    await expect(page).toHaveURL(/\/admin\/finance\/transactions$/)
    await expect(main.getByRole('button', { name: 'Внести' })).toBeVisible()
  })

  test('a recent payment says who, what for, which kind and the note, and skips what is empty', async ({ page }) => {
    await open(page, '/admin/finance')
    const names = page.locator('main p.line-clamp-6')
    const job = 'Фирменный стиль, упаковка и сайт для сети магазинов'
    await expect(names).toHaveCount(4)
    expect((await names.allTextContents()).map((text) => text.replaceAll('\u00A0', ' ')).sort()).toEqual([
      `Ромашка - ${job} - Оплата по договору - второй платёж из трёх, остаток после сдачи`, job, 'Расход', 'Прочее',
    ].sort())
    for (const name of await names.all()) expect(await name.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
  })

  test('the calendar stops where the books do', async ({ page }) => {
    await open(page, '/admin/finance/calendar?month=2026-11')
    await page.goto('/admin/finance/calendar?month=2027-01')
    await expect(page.getByText('Январь 2027').or(page.getByText('Янв 2027'))).toBeVisible()
    await expect(page.getByRole('button', { name: 'Предыдущий месяц' })).toBeDisabled()
    await page.goto('/admin/finance/archive/2026/calendar')
    await expect(page.getByRole('button', { name: 'Следующий месяц' })).toBeDisabled()
    await page.getByRole('button', { name: 'Предыдущий месяц' }).click()
    await expect(page).toHaveURL(/archive\/2026\/calendar\?month=2026-11$/)
  })

  test('a date of the closed year is pointed out before saving, and the message says where it went', async ({ page }) => {
    const changed = await open(page, '/admin/finance/transactions?new=1')
    const form = page.getByRole('dialog')
    await form.getByPlaceholder('0').first().fill('1000')
    await expect(form.getByText('запись уйдёт в архив')).toHaveCount(0)
    await form.locator('input[type=date]').fill('2026-12-30')
    await expect(form.getByText('запись уйдёт в архив')).toBeVisible()
    await form.locator('button[type=submit]').click()
    await expect(page.getByText('Сохранено в архив 2026')).toBeVisible()
    expect(changed).toMatchObject([['POST /api/finance/transactions', { date: '2026-12-30' }]])
  })

  test('a year that is not closed has no archive', async ({ page }) => {
    await signIn(page)
    for (const [year, status] of [['2026', 200], ['2027', 404], ['2019', 404]] as const) {
      expect((await page.request.get(`/admin/finance/archive/${year}/projects`)).status(), year).toBe(status)
    }
  })
})
