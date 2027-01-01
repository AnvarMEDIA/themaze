/**
 * The company's books, by year. Client-safe.
 *
 * A closed year is an archive, to be looked at and exported; everything after
 * it is the books in use, and those start from zero. Nothing is moved and
 * nothing is deleted: a record is in the one or the other by its own date,
 * every time it is read. Take a year off the list and it is open again.
 *
 * To close 2027, add it to the list. Never by the calendar alone: closing a
 * year takes what clients still owe for it out of the figures, and that is for
 * the studio to decide.
 */
import { siteDay } from '../stats/time'
import { studioNow } from './date'
import { isoDate, monthOf } from './period'
import type { FinanceClient, FinanceProject, FinanceRecurring, FinanceTransaction } from './types'

const CLOSED = [2026]

export interface Books {
  /** The archived year, or null for the books in use. */
  year: number | null
  /** The first and the last day in them. Empty: no limit that way. */
  from: string
  to: string
}

/** The first archive holds whatever came before its year too. */
export const ARCHIVES: Books[] = CLOSED.map((year, i) => ({
  year, from: i > 0 ? `${CLOSED[i - 1] + 1}-01-01` : '', to: `${year}-12-31`,
}))
export const CURRENT: Books = { year: null, from: `${CLOSED[CLOSED.length - 1] + 1}-01-01`, to: '' }

export const archiveOf = (year: string | null | undefined): Books | null =>
  ARCHIVES.find((b) => String(b.year) === year) ?? null

/** The books a day belongs to. */
export const booksOf = (day: string): Books => ARCHIVES.find((b) => day <= b.to) ?? CURRENT

/** The day these books stand at: today, or the last day of an archived year. */
export const asOf = ({ year }: Books): Date => (year === null ? studioNow() : new Date(year, 11, 31, 12))

/** The month these books stand at: this one, or the last one of an archived year. */
export const monthAt = (books: Books): string => monthOf(isoDate(asOf(books)))

/** `month` (YYYY-MM) if these books have it, otherwise the one they stand at. */
export const monthIn = (month: string, books: Books): string =>
  (booksOf(`${month}-01`).year === books.year ? month : monthAt(books))

/* ── Which books a record is in ─────────────────────────────────────────── */

/** The studio's day at a moment; empty for a record that does not say. */
const dayAt = (moment: string) => (Number.isNaN(Date.parse(moment)) ? '' : siteDay(new Date(moment)))

export const transactionDay = (t: Pick<FinanceTransaction, 'date' | 'createdAt'>) => t.date?.slice(0, 10) || dayAt(t.createdAt)
/** A project is in the books of the year it starts in. */
export const projectDay = (p: Pick<FinanceProject, 'startDate' | 'createdAt'>) => p.startDate?.slice(0, 10) || dayAt(p.createdAt)

/**
 * Written down before its year was closed, so only to be looked at. What is
 * recorded late, or with a slip in the year, can still be put right.
 */
export function isSealed(day: string, createdAt: string): boolean {
  const { year, to } = booksOf(day)
  return year !== null && dayAt(createdAt) <= to
}

export interface Rows {
  clients: FinanceClient[]
  projects: FinanceProject[]
  txns: FinanceTransaction[]
  recurring: FinanceRecurring[]
}

/**
 * What of the whole ledger is in these books. Clients and schedules go on from
 * year to year; an archive shows the clients it has something about.
 *
 * To be right about projects it has to be given the payments, and the other
 * way round: a link to a project of other books is left out, since here it
 * would name nothing, and the money would be lost from the reports.
 */
export function inBooks(all: Partial<Rows>, books: Books): Rows {
  const here = (day: string) => booksOf(day).year === books.year
  const every = all.txns ?? []

  const projects = (all.projects ?? []).filter((p) => here(projectDay(p))).map((p) => {
    // A prepayment taken in December for a job that starts in January: income
    // of the old year, but the client has paid it and does not owe it.
    const carried = every.filter((t) => t.projectId === p.id && t.type === 'income' && transactionDay(t) < books.from)
    return carried.length > 0 ? { ...p, carried } : p
  })
  const ids = new Set(projects.map((p) => p.id))
  const linked = <T extends { projectId: string | null }>(row: T): T =>
    (row.projectId && !ids.has(row.projectId) ? { ...row, projectId: null } : row)
  const titles = new Map((all.projects ?? []).map((p) => [p.id, p.title]))
  const txns = every.filter((t) => here(transactionDay(t))).map((t) => {
    const row = linked(t)
    // Its name is still worth showing beside the payment.
    return row === t ? t : { ...row, otherProject: titles.get(t.projectId!) }
  })

  const clients = all.clients ?? []
  if (books.year === null) return { projects, txns, clients, recurring: (all.recurring ?? []).map(linked) }

  const named = new Set([...projects, ...txns].map((r) => r.clientId))
  return { projects, txns, clients: clients.filter((c) => dayAt(c.createdAt) <= books.to || named.has(c.id)), recurring: [] }
}
