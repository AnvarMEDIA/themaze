import { test, expect } from '@playwright/test'
import { SignJWT } from 'jose'
import {
  currentCopy, listFinanceCopies, parseCopy, previewRestore, readFinanceCopy, restoreBooks, saveFinanceCopy,
} from '../../lib/finance/backup'
import { createClient, createTransaction, deleteTransaction, listClients, listTransactions, updateTransaction } from '../../lib/finance/data'
import { createExpense, deleteExpense, listCategories, listExpenses } from '../../lib/mfc/data'
import { writeStore } from '../../lib/store'
import { useFinanceSandbox } from './financeSandbox'

/**
 * Copies of Finance and MFC: what goes in, what putting one back does, and
 * who can get at them. Made-up data in a temporary folder; the requests at
 * the end are refused by whatever server they reach.
 */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')

test.describe('copy and restore', () => {
  const box = useFinanceSandbox()

  const payment = (amount: number) => createTransaction({
    type: 'income', projectId: null, clientId: null, amount, currency: 'UZS', date: '2026-12-01', method: 'bank', category: 'Логотип', note: '',
  })
  const spent = (amount: number) => createExpense({ categoryId: null, amount, currency: 'UZS', date: '2026-12-01', note: '', method: 'card' })
  const amounts = async () => [
    (await listTransactions()).map((t) => t.amount).sort((a, b) => a - b),
    (await listExpenses()).map((e) => e.amount).sort((a, b) => a - b),
  ]
  const books = async (name: string) => parseCopy(JSON.parse((await readFinanceCopy(name))!))!

  test('a copy holds both ledgers and no secrets', async () => {
    await createClient({ name: 'Ромашка', company: '', email: '', phone: '', notes: '', status: 'active' })
    await payment(1000)
    await spent(50)
    await listCategories()
    await writeStore('mfc_telegram', { chatId: 77, secret: 'telegram-secret' })
    await writeStore('finance_auth', { hash: 'password-hash' })

    const { name, reason } = await saveFinanceCopy('nightly')
    expect(reason).toBe('nightly')
    const file = (await readFinanceCopy(name))!
    expect(JSON.parse(file)).toMatchObject({
      version: 2, reason: 'nightly',
      counts: { clients: 1, projects: 0, transactions: 1, recurring: 0, categories: 18, expenses: 1 },
      transactions: [{ amount: 1000 }], mfc: { expenses: [{ amount: 50 }] },
    })
    expect(file).not.toContain('telegram-secret')
    expect(file).not.toContain('password-hash')
    expect(parseCopy(JSON.parse(await currentCopy()))).not.toBeNull()
  })

  test('the preview says what will change, and the restore does exactly that', async () => {
    const kept = await payment(1000)
    const lost = await payment(2000)
    await spent(50)
    const copy = await saveFinanceCopy('nightly')

    await updateTransaction(kept.id, { amount: 1500 })
    await deleteTransaction(lost.id)
    await payment(3000)
    const [expense] = await listExpenses()
    await deleteExpense(expense.id)

    const from = await books(copy.name)
    const preview = await previewRestore(from)
    expect(preview.changes.find((c) => c.section === 'transactions')).toMatchObject({ now: 2, inCopy: 2, added: 1, removed: 1, changed: 1 })
    expect(preview.changes.find((c) => c.section === 'expenses')).toMatchObject({ added: 1, removed: 0, changed: 0 })
    expect(await amounts(), 'looking changes nothing').toEqual([[1500, 3000], []])

    const result = await restoreBooks(from, preview.state)
    expect(result).toMatchObject({ ok: true, restored: ['transactions', 'expenses'] })
    expect(await amounts()).toEqual([[1000, 2000], [50]])
    expect((await previewRestore(from)).changes.every((c) => c.added + c.removed + c.changed === 0)).toBe(true)

    // And back again, from the copy taken on the way.
    const undo = (await listFinanceCopies()).find((c) => c.reason === 'before-restore')!
    const back = await books(undo.name)
    expect(await restoreBooks(back, (await previewRestore(back)).state)).toMatchObject({ ok: true })
    expect(await amounts()).toEqual([[1500, 3000], []])
  })

  test('data that changed after the preview is not written over', async () => {
    await payment(1000)
    const from = await books((await saveFinanceCopy('nightly')).name)
    await payment(2000)
    const { state } = await previewRestore(from)
    await spent(70)
    expect(await restoreBooks(from, state)).toEqual({ ok: false, reason: 'moved-on' })
    expect(await amounts()).toEqual([[1000, 2000], [70]])
  })

  test('a restore cut short says so, and can be finished', async () => {
    await payment(1000)
    await spent(50)
    const from = await books((await saveFinanceCopy('nightly')).name)
    await payment(2000)
    await spent(60)
    const { state } = await previewRestore(from)

    box.breakWrites('mfc_expenses')
    expect(await restoreBooks(from, state))
      .toMatchObject({ ok: false, reason: 'incomplete', restored: ['transactions'] })

    box.repairWrites('mfc_expenses')
    expect(await restoreBooks(from, (await previewRestore(from)).state)).toMatchObject({ ok: true })
    expect(await amounts()).toEqual([[1000], [50]])
  })

  test('a file from before MFC was included leaves MFC alone', async () => {
    await payment(1000)
    await spent(50)
    const { mfc: _mfc, ...old } = JSON.parse(await currentCopy())
    const from = parseCopy({ ...old, version: 1, transactions: [] })!
    const { changes, state } = await previewRestore(from)
    expect(changes.map((c) => c.section)).not.toContain('expenses')
    await restoreBooks(from, state)
    expect(await amounts()).toEqual([[], [50]])
  })

  test('a file that is not a whole copy is refused', async () => {
    await payment(1000)
    const whole = JSON.parse(await currentCopy())
    expect(parseCopy(whole)).not.toBeNull()
    for (const broken of [
      null, {}, [], 'copy', { ...whole, version: 3 }, { ...whole, transactions: undefined }, { ...whole, mfc: undefined },
      { ...whole, transactions: [{ id: 'x', amount: '5' }] }, { ...whole, projects: 'none' },
    ]) expect(parseCopy(broken), JSON.stringify(broken)?.slice(0, 60)).toBeNull()
  })

  test('only a stored copy can be asked for by name', async () => {
    await saveFinanceCopy('nightly')
    for (const name of ['../finance_settings.json', 'finance_settings.json', '2026-01-01T000000-nightly.json', '']) {
      expect(await readFinanceCopy(name), name).toBeNull()
    }
    expect(await listClients()).toEqual([])
  })
})

test.describe('who can get at them', () => {
  const ROUTES = [
    ['GET', '/api/finance/backup'], ['GET', '/api/finance/backup?copy=x'], ['GET', '/api/finance/backup/copies'],
    ['POST', '/api/finance/backup/restore'], ['GET', '/api/finance/fx/review'], ['POST', '/api/finance/fx/review'],
    ['GET', '/api/finance/fx/backfill'], ['POST', '/api/finance/fx/backfill'], ['POST', '/api/finance/undo'],
  ] as const

  test('nothing opens without a session', async ({ request }) => {
    for (const [method, url] of ROUTES) expect((await request.fetch(url, { method, data: method === 'POST' ? {} : undefined })).status(), url).toBe(401)
    expect((await request.get('/api/backup')).status()).toBe(401)
  })

  test('the admin password alone does not open them', async ({ request, baseURL }) => {
    const secret = process.env.JWT_SECRET
    test.skip(!secret || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(baseURL ?? ''), 'needs the local server\'s own secret')
    const token = await new SignJWT({ role: 'admin' })
      .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setIssuer('maze.uz/admin').setAudience('maze.uz/admin-ui')
      .setSubject('admin').setExpirationTime('10m').sign(new TextEncoder().encode(secret))
    const headers = { cookie: `maze_admin_token=${token}` }
    for (const [method, url] of ROUTES) {
      expect((await request.fetch(url, { method, headers, data: method === 'POST' ? {} : undefined })).status(), url).toBe(401)
    }
  })
})
