import { test, expect } from '@playwright/test'
import { moveCategory } from '../../components/admin/finance/mfc/shared'
import {
  brokenLink, createClient, createProject, createRecurring, createTransaction, getTransaction,
  listClients, listProjects, listRecurring, listTransactions, updateTransaction,
} from '../../lib/finance/data'
import { isSure, suggestKind } from '../../lib/finance/expenseKind'
import { isCalendarDate, periodFromParams } from '../../lib/finance/period'
import { deleteWithUndo, undoDelete } from '../../lib/finance/trash'
import { parsePatch, ProjectSchema, TransactionSchema, TransactionUpdateSchema } from '../../lib/finance/validation'
import { createExpense, getCategory, listCategories, listExpenses, updateCategory } from '../../lib/mfc/data'
import { keywordList, storedKeywords, typedKeywords } from '../../lib/mfc/keywords'
import { mfcPeriodFromParams } from '../../lib/mfc/period'
import { parseExpenses } from '../../lib/mfc/telegram/parse'
import type { MfcCategory } from '../../lib/mfc/types'
import { MfcCategorySchema, MfcCategoryUpdateSchema, MfcExpenseSchema } from '../../lib/mfc/validation'
import { useFinanceSandbox } from './financeSandbox'

/** What the finance and MFC forms accept, and what becomes of it. Made-up data in a temporary folder. */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')
const box = useFinanceSandbox()

const spend = {
  type: 'expense' as const, projectId: null, clientId: null, amount: 100_000, currency: 'UZS' as const,
  date: '2026-12-01', method: 'bank' as const, category: 'Figma', note: '',
}
const work = {
  title: 'Site', clientId: null, amount: 1000, currency: 'USD' as const, status: 'active' as const,
  startDate: '2026-12-01', endDate: '', description: '',
}
const client = { name: 'Someone', company: '', email: '', phone: '', notes: '', status: 'active' as const }
const rent = {
  title: 'Rent', type: 'expense' as const, amount: 500, currency: 'UZS' as const, clientId: null, projectId: null,
  method: 'bank' as const, category: '', note: '', interval: 'monthly' as const, startDate: '2026-12-01', endDate: '', active: true,
}
const patchOf = (raw: object) => {
  const parsed = parsePatch(TransactionUpdateSchema, raw)
  if (!parsed.success) throw parsed.error
  return parsed.data
}

test.describe('the kind of spending and who got it', () => {
  test('can be cleared, and are gone from the row', async () => {
    const tx = await createTransaction({ ...spend, expenseKind: 'subscriptions', payee: 'Figma' })
    await updateTransaction(tx.id, patchOf({ expenseKind: null, payee: '' }))
    const row = (box.stored<object[]>('finance_transactions'))[0]
    expect(row).not.toHaveProperty('expenseKind')
    expect(row).not.toHaveProperty('payee')
  })

  test('stay when a change is about something else', async () => {
    const tx = await createTransaction({ ...spend, expenseKind: 'subscriptions', payee: 'Figma' })
    await updateTransaction(tx.id, patchOf({ note: 'yearly' }))
    expect(await getTransaction(tx.id)).toMatchObject({ note: 'yearly', expenseKind: 'subscriptions', payee: 'Figma' })
  })

  test('do not follow a row that became income', async () => {
    const tx = await createTransaction({ ...spend, expenseKind: 'payroll', payee: 'Someone' })
    await updateTransaction(tx.id, patchOf({ type: 'income' }))
    const row = (await getTransaction(tx.id))!
    expect(row.type).toBe('income')
    expect(row.expenseKind).toBeUndefined()
    expect(row.payee).toBeUndefined()
  })
})

test('a date has to be on the calendar', () => {
  for (const good of ['2026-12-30', '2024-02-29']) expect(isCalendarDate(good), good).toBe(true)
  for (const bad of ['2026-02-31', '2026-13-01', '0206-12-01', '2026-2-1', '', null, undefined]) {
    expect(isCalendarDate(bad), String(bad)).toBe(false)
  }
  for (const date of ['2026-02-31', '0206-12-01']) {
    expect(TransactionSchema.safeParse({ ...spend, date }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...work, endDate: date }).success).toBe(false)
    expect(MfcExpenseSchema.safeParse({ categoryId: null, amount: 1, currency: 'UZS', date }).success).toBe(false)
  }
  // A window with a day that is not there is no window at all.
  const now = new Date(2026, 11, 15, 12)
  expect(periodFromParams({ preset: 'month', from: '2026-02-31' }, now)).toMatchObject({ from: '2026-12-01', preset: 'month' })
  expect(mfcPeriodFromParams({ preset: 'custom', from: '2026-02-31', to: '2026-03-05' })).toMatchObject({ from: '', to: '2026-03-05' })
})

test('a payment of nothing is refused; a project may be worth nothing', () => {
  expect(TransactionSchema.safeParse({ ...spend, amount: 0 }).success).toBe(false)
  expect(TransactionSchema.safeParse(spend).success).toBe(true)
  expect(ProjectSchema.safeParse({ ...work, amount: 0 }).success).toBe(true)
})

test('a link has to lead somewhere, unless it is an old one', async () => {
  const { id } = await createClient(client)
  const project = await createProject({ ...work, clientId: id })
  expect(await brokenLink({ projectId: project.id, clientId: id })).toBeNull()
  expect(await brokenLink({ projectId: null, clientId: null })).toBeNull()
  expect(await brokenLink({ projectId: 'gone' })).toBe('project')
  expect(await brokenLink({ projectId: project.id, clientId: 'gone' })).toBe('client')
  expect(await brokenLink({ clientId: 'gone' }, { clientId: 'gone' })).toBeNull()
})

test.describe('guessing the kind', () => {
  const kind = (category: string, note = '') => suggestKind({ category, note, payee: '' })

  test('goes by words, not by letters inside them', () => {
    expect(kind('Taxi').kind).toBe('travel')
    expect(kind('Taxes 2026').kind).toBe('taxes')
    expect(kind('Аренда офиса').kind).toBe('rent')
    expect(kind('Субаренда').kind).toBe('rent')
    expect(kind('Оплата', 'за газ').kind).toBe('utilities')
    expect(kind('ЗП Ислом').kind).toBe('payroll')
    expect(kind('Ish haqi').kind).toBe('payroll')
    expect(kind('Реклама в Instagram').kind).toBe('marketing')
    for (const other of ['Магазин 24', 'Доклад 5', 'Случай 1', 'Аналог 3', 'Газета 7', 'Parent 2']) {
      expect(kind(other).reason, other).toBe('none')
    }
  })

  test('is only ticked when a word or a known payee speaks for it', () => {
    const haircut = kind('Стрижка')
    expect(haircut).toMatchObject({ kind: 'payroll', reason: 'name-like' })
    expect(isSure(haircut.reason)).toBe(false)
    expect(isSure(kind('Figma').reason)).toBe(true)
    expect(isSure(suggestKind({ category: 'Ислом', note: '', payee: '' }, new Set(['ислом'])).reason)).toBe(true)
  })
})

test.describe('category keywords', () => {
  test('a phrase between commas stays whole', () => {
    expect(typedKeywords('подарок, День  рождения; цветы,')).toEqual(['подарок', 'день рождения', 'цветы'])
    expect(keywordList(storedKeywords(['подарок', 'день рождения']))).toEqual(['подарок', 'день рождения'])
    expect(keywordList(storedKeywords(['корпоративный подарок']))).toEqual(['корпоративный подарок'])
    expect(typedKeywords('такси метро')).toEqual(['такси', 'метро'])
    expect(typedKeywords('')).toEqual([])
  })

  test('lists saved before are read as they always were', () => {
    expect(keywordList('такси, метро автобус;бусик')).toEqual(['такси', 'метро', 'автобус', 'бусик'])
    expect(keywordList('цветы туй день рождения gift')).toEqual(['цветы', 'туй', 'gift', 'день рождения'])
    expect(keywordList(undefined)).toEqual([])
  })

  test('are saved one to a line, and left alone by a change to something else', () => {
    const saved = MfcCategorySchema.parse({ name: 'Gifts', icon: '🎁', keywords: 'подарок, день рождения' })
    expect(keywordList(saved.keywords)).toEqual(['подарок', 'день рождения'])
    expect(parsePatch(MfcCategoryUpdateSchema, { archived: true })).toEqual({ success: true, data: { archived: true } })
  })

  test('a birthday is a gift; a day is not', async () => {
    const categories = await listCategories()
    const gifts = categories.find((c) => c.name === 'Gifts')!
    const read = (text: string) => parseExpenses(text, categories, 'UZS', '2026-12-30')
    expect(read('200000 день рождения Ани')).toMatchObject([{ ok: true, value: { categoryId: gifts.id } }])
    expect(read('200000 день в горах')).toMatchObject([{ ok: true, value: { categoryId: null } }])
  })
})

test('an arrow moves a category past the one that can be seen', () => {
  const list = (['a', 'hidden', 'b', 'c'] as const).map((id, order) => ({ id, order, archived: id === 'hidden' }) as unknown as MfcCategory)
  const ids = (dir: 1 | -1, id: string, all = false) => moveCategory(list, id, dir, (c) => all || !c.archived)?.map((c) => c.id)
  expect(ids(1, 'a')).toEqual(['hidden', 'b', 'a', 'c'])
  expect(ids(-1, 'b')).toEqual(['b', 'a', 'hidden', 'c'])
  expect(ids(1, 'a', true)).toEqual(['hidden', 'a', 'b', 'c'])
  expect(ids(-1, 'a')).toBeUndefined()
  expect(ids(1, 'c')).toBeUndefined()
  expect(moveCategory(list, 'a', 1, () => true)!.map((c) => c.order)).toEqual([0, 1, 2, 3])
})

test.describe('deleting can be undone', () => {
  test('a payment comes back as it was', async () => {
    const tx = await createTransaction({ ...spend, expenseKind: 'subscriptions', fxRate: 1, fxBase: 'UZS' })
    const undo = (await deleteWithUndo('transaction', tx.id))!
    expect(await listTransactions()).toEqual([])
    expect(await undoDelete(undo)).toBe(true)
    expect(await listTransactions()).toEqual([JSON.parse(JSON.stringify(tx))])
    // Once: a second click adds nothing.
    expect(await undoDelete(undo)).toBe(false)
    expect(await listTransactions()).toHaveLength(1)
  })

  test('a client comes back with the projects, payments and schedules it had', async () => {
    const { id } = await createClient(client)
    const other = await createClient({ ...client, name: 'Other' })
    const project = await createProject({ ...work, clientId: id })
    const mine = await createTransaction({ ...spend, clientId: id })
    const moved = await createTransaction({ ...spend, clientId: id })
    const never = await createTransaction(spend)
    await createRecurring({ ...rent, clientId: id })

    const undo = (await deleteWithUndo('client', id))!
    expect((await listProjects())[0].clientId).toBeNull()
    // Given to someone else in the meantime: that stands.
    await updateTransaction(moved.id, { clientId: other.id })

    expect(await undoDelete(undo)).toBe(true)
    expect((await listClients()).map((c) => c.id).sort()).toEqual([id, other.id].sort())
    expect((await listProjects()).find((p) => p.id === project.id)!.clientId).toBe(id)
    expect((await listRecurring())[0].clientId).toBe(id)
    const links = new Map((await listTransactions()).map((t) => [t.id, t.clientId]))
    expect([links.get(mine.id), links.get(moved.id), links.get(never.id)]).toEqual([id, other.id, null])
  })

  test('so do a project, a schedule, a personal expense and its category', async () => {
    const project = await createProject(work)
    const paid = await createTransaction({ ...spend, projectId: project.id })
    await undoDelete((await deleteWithUndo('project', project.id))!)
    expect((await getTransaction(paid.id))!.projectId).toBe(project.id)

    const schedule = await createRecurring(rent)
    await undoDelete((await deleteWithUndo('recurring', schedule.id))!)
    expect(await listRecurring()).toEqual([schedule])

    const [category] = await listCategories()
    const expense = await createExpense({ categoryId: category.id, amount: 5000, currency: 'UZS', date: '2026-12-01', note: '', method: 'card' })
    const undo = (await deleteWithUndo('mfcCategory', category.id))!
    expect((await listExpenses())[0].categoryId).toBeNull()
    await undoDelete(undo)
    expect((await listExpenses())[0].categoryId).toBe(category.id)
    expect((await getCategory(category.id))!.name).toBe(category.name)
    await undoDelete((await deleteWithUndo('mfcExpense', expense.id))!)
    expect(await listExpenses()).toHaveLength(1)
  })

  test('nothing is deleted when the copy cannot be kept', async () => {
    const tx = await createTransaction(spend)
    box.breakWrites('finance_trash')
    await expect(deleteWithUndo('transaction', tx.id)).rejects.toThrow()
    expect(await listTransactions()).toHaveLength(1)
  })

  test('what is not there cannot be deleted or brought back', async () => {
    expect(await deleteWithUndo('project', 'nobody')).toBeNull()
    expect(await undoDelete('nothing')).toBe(false)
  })
})

test('a word the bot learns joins the list without breaking it up', async () => {
  const gifts = (await listCategories()).find((c) => c.name === 'Gifts')!
  const known = keywordList(gifts.keywords)
  await updateCategory(gifts.id, { keywords: storedKeywords([...known, 'сувенир']) })
  expect(keywordList((await getCategory(gifts.id))!.keywords)).toEqual([...known, 'сувенир'])
  expect(known).toContain('день рождения')
})
