import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, expect, type Page } from '@playwright/test'
import { answerAbout, writeBooks } from './financeAnswers'
import { SIGNED_IN, signIn } from './financeSession'
import { useFinanceSandbox } from './financeSandbox'

/**
 * Finance and MFC when something does not answer. Books that could not be
 * read must never look empty, a password that could not be checked is neither
 * wrong nor missing, and every screen says so and loads on "try again".
 *
 * The screens need a session, signed with JWT_SECRET, so they run only
 * against a server on this machine; every answer they get is made up here.
 */

test('books that cannot be read are a failure, never empty books or a missing password', async ({}, info) => {
  test.skip(info.project.name !== 'chromium', 'no pages: once is enough')
  let up = false
  const server = http.createServer((_, res) => {
    res.writeHead(up ? 200 : 403, { 'content-type': 'application/json' })
      .end(up ? '{"hasMore":false,"blobs":[]}' : '{"error":{"code":"forbidden"}}')
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const env = {
    BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_test_test', VERCEL_BLOB_RETRIES: '0',
    VERCEL_BLOB_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    STORE_DEV_DIR: info.outputPath('none'),
  }
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]))
  // The store picks its backend as it loads: load it afresh, with Blob on, and
  // put the loaded one back after. Two of them, each remembering its own last
  // writes, would show the tests that follow here each other's records.
  const ours = () => Object.keys(require.cache).filter((k) => /[\\/]lib[\\/](store\.ts|finance[\\/]|mfc[\\/])/.test(k))
  const loaded = ours().map((k) => [k, require.cache[k]] as const)
  const drop = () => ours().forEach((k) => delete require.cache[k])
  Object.assign(process.env, env)
  drop()
  try {
    const books = require('../../lib/finance/data') as typeof import('../../lib/finance/data')
    const mfc = require('../../lib/mfc/data') as typeof import('../../lib/mfc/data')
    const { isFinancePasswordSet, verifyFinancePassword } = require('../../lib/finance/auth') as typeof import('../../lib/finance/auth')
    const { getFinanceSettings } = require('../../lib/finance/settings') as typeof import('../../lib/finance/settings')
    const { getTgConfig } = require('../../lib/mfc/telegram/config') as typeof import('../../lib/mfc/telegram/config')
    const reads: Record<string, () => Promise<unknown>> = {
      clients: books.listClients, projects: books.listProjects, transactions: books.listTransactions, recurring: books.listRecurring,
      expenses: mfc.listExpenses, categories: mfc.listCategories, settings: getFinanceSettings, telegram: getTgConfig,
      'is there a password': isFinancePasswordSet, 'is it this password': () => verifyFinancePassword('anything'),
    }
    for (const [what, read] of Object.entries(reads)) await expect(read(), what).rejects.toThrow('Blob read failed')
    // The same store answering that nothing is saved yet is not a failure.
    up = true
    expect(await books.listTransactions()).toEqual([])
    expect(await mfc.listExpenses()).toEqual([])
    expect(await isFinancePasswordSet()).toBe(false)
  } finally {
    for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
    drop()
    for (const [k, mod] of loaded) require.cache[k] = mod
    server.close()
  }
})

/* ── The screens ─────────────────────────────────────────────────────────── */

type Answer = 'ok' | 'down' | 'offline' | 'locked' | 'nonsense'

/** Opens the section with every finance request answered here; `answer` can change on the way. */
async function open(page: Page, path: string, first: Answer) {
  const server = { answer: first, asked: [] as string[] }
  await signIn(page)
  await page.route('**/api/finance/**', async (route) => {
    const url = new URL(route.request().url())
    server.asked.push(`${route.request().method()} ${url.pathname}`)
    if (server.answer === 'offline') return route.abort()
    // An error nobody caught: Next answers 500 with nothing in it.
    if (server.answer === 'down') return route.fulfill({ status: 500, body: '' })
    // Finance is locked, the admin session is not: /status needs only that one.
    if (server.answer === 'locked' && !url.pathname.endsWith('/status')) return route.fulfill({ status: 401, json: { error: 'Finance locked' } })
    if (server.answer === 'nonsense') return route.fulfill({ json: {} })
    return route.fulfill({ json: await answerAbout(url) })
  })
  await page.goto(path)
  return server
}

/** Each screen, and something that is on it only once its figures came. */
const SCREENS: Array<[string, string | RegExp]> = [
  ['/login/finance', 'Выручка'],
  ['/login/finance/calendar', /\d/],
  ['/login/finance/transactions', 'Операции'],
  ['/login/finance/projects', 'Проекты'],
  ['/login/finance/clients', 'Ромашка'],
  ['/login/finance/clients/c1', 'Ромашка'],
  ['/login/finance/recurring', 'Аренда'],
  ['/login/finance/reports', 'Отчёты'],
  ['/login/finance/settings', 'Базовая валюта'],
  ['/login/mfc', 'Продукты'],
  ['/login/mfc/expenses', 'Продукты'],
  ['/login/mfc/categories', 'Продукты'],
  ['/login/mfc/telegram', 'Привязка'],
]

test.describe('screens', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  useFinanceSandbox()
  test.beforeEach(writeBooks)

  for (const [path, sign] of SCREENS) {
    test(`${path}: says it could not load, and loads on "try again"`, async ({ page }) => {
      const server = await open(page, path, 'down')
      const main = page.locator('main')
      const failed = main.getByRole('alert').filter({ hasText: 'Не удалось загрузить' })
      await expect(failed.first()).toBeVisible()
      // Neither empty books nor the public site's error page.
      await expect(page.locator('body')).not.toContainText(/Пока нет|Пока пусто|ERROR · 500/)
      server.answer = 'offline'
      await failed.first().getByRole('button', { name: 'Повторить' }).click()
      await expect(failed.first()).toBeVisible()

      server.answer = 'ok'
      while (await failed.count()) {
        const left = await failed.count()
        await failed.first().getByRole('button', { name: 'Повторить' }).click()
        await expect.poll(() => failed.count()).toBeLessThan(left)
      }
      await expect(main.getByText(sign).filter({ visible: true }).first()).toBeVisible()
    })
  }

  test('a lapsed session leads to the password and back to the same screen', async ({ page }) => {
    await open(page, '/login/finance/projects', 'locked')
    await expect(page).toHaveURL(/\/login\/finance\/unlock\?next=%2Flogin%2Ffinance%2Fprojects$/)
  })

  test('a failed refresh leaves what is shown and says so; a failed delete deletes nothing', async ({ page }) => {
    const server = await open(page, '/login/finance/clients', 'ok')
    await expect(page.getByText('Ромашка').first()).toBeVisible()
    server.answer = 'offline'
    page.on('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Удалить' }).first().click()
    await expect(page.getByText('Не удалось удалить')).toBeVisible()
    await expect(page.getByText('Ромашка').first()).toBeVisible()
  })

  test('a screen that breaks keeps the section around it', async ({ page }) => {
    const server = await open(page, '/login/finance/reports', 'nonsense')
    await expect(page.getByText('Экран не открылся')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Отчёты' })).toBeVisible()
    server.answer = 'ok'
    await page.getByRole('button', { name: 'Повторить' }).click()
    await expect(page.getByText('Экран не открылся')).toHaveCount(0)
    await expect(page.locator('main').getByText('Отчёты').last()).toBeVisible()
  })

  test('a file that cannot be made is said on the screen, which stays', async ({ page }) => {
    const server = await open(page, '/login/finance', 'ok')
    await expect(page.getByRole('link', { name: 'Выгрузить CSV' })).toBeVisible()
    server.answer = 'down'
    await page.getByRole('link', { name: 'Выгрузить CSV' }).click()
    await expect(page.getByText('Не удалось скачать файл')).toBeVisible()
    await expect(page).toHaveURL(/\/login\/finance$/)
  })

  test('the lock says "locked" only when it is', async ({ page }) => {
    const server = await open(page, '/login/mfc', 'ok')
    await expect(page.getByText('Продукты').filter({ visible: true }).first()).toBeVisible()
    server.answer = 'down'
    await page.getByRole('button', { name: 'Заблокировать' }).first().click()
    await expect(page.getByText('Не удалось заблокировать раздел')).toBeVisible()
    await expect(page).toHaveURL(/\/login\/mfc$/)
  })

  test('the password screen: not checked is not wrong, and never "set a new one"', async ({ page }) => {
    const server = await open(page, '/login/finance/unlock', 'down')
    await expect(page.getByRole('alert').filter({ hasText: 'Не удалось загрузить' })).toBeVisible()
    await expect(page.locator('input')).toHaveCount(0)
    server.answer = 'ok'
    await page.getByRole('button', { name: 'Повторить' }).click()
    const password = page.locator('input[type=password]')
    await expect(password).toHaveCount(1)
    await password.fill('made-up-password')
    server.answer = 'down'
    await page.locator('form button[type=submit]').click()
    await expect(page.getByText('пароль не проверен')).toBeVisible()
    await expect(password).toHaveValue('made-up-password')
  })
})
