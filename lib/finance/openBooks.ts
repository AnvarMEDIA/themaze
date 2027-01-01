/**
 * Everything a finance figure is worked out from, for the year that was asked
 * about: one way in, so that no screen counts records of other books.
 *
 * Server-only.
 */
import { NextResponse } from 'next/server'
import { archiveOf, asOf, booksOf, CURRENT, inBooks, isSealed, projectDay, transactionDay } from './books'
import { getProject, listClients, listProjects, listRecurring, listTransactions } from './data'
import { periodFromParams } from './period'
import { getEffectiveFinanceSettings } from './settings'

/** `?books=2026` asks about an archive; without it, the books in use. */
export const askedBooks = (q: URLSearchParams) => archiveOf(q.get('books')) ?? CURRENT

export type OpenBooks = Awaited<ReturnType<typeof openBooks>>

export async function openBooks(q: URLSearchParams) {
  const books = askedBooks(q)
  const [clients, projects, txns, recurring, settings] = await Promise.all([
    listClients(), listProjects(), listTransactions(), listRecurring(), getEffectiveFinanceSettings(books.to),
  ])
  const now = asOf(books)
  const asked = periodFromParams({ preset: q.get('preset'), from: q.get('from'), to: q.get('to') }, now)
  return {
    ...inBooks({ clients, projects, txns, recurring }, books),
    books,
    /** The day the figures stand at. */
    now,
    settings,
    /** No wider than the books: "all time" begins where they do. */
    period: {
      ...asked,
      from: asked.from > books.from ? asked.from : books.from,
      to: asked.to && (!books.to || asked.to < books.to) ? asked.to : books.to,
    },
  }
}

/** The answer to a change of what a closed year already had; null when the change may go ahead. */
export const sealedAnswer = (day: string, createdAt: string): NextResponse | null =>
  (isSealed(day, createdAt) ? NextResponse.json({ error: 'year_closed' }, { status: 409 }) : null)

/** The closed year that has something about a client, which then has to keep their name; null when none has. */
export async function archivedClient(id: string): Promise<number | null> {
  const [projects, txns] = await Promise.all([listProjects(), listTransactions()])
  const days = [
    ...projects.filter((p) => p.clientId === id).map(projectDay),
    ...txns.filter((t) => t.clientId === id).map(transactionDay),
  ]
  return days.map((day) => booksOf(day).year).find((year) => year !== null) ?? null
}

/**
 * A screen does not show a link to a project of other books, so its empty
 * field is no decision to remove one. `day` is the record's own; without it,
 * the record belongs to the books in use.
 */
export async function keepUnseenLink<T extends { projectId?: string | null }>(
  patch: T, before: { projectId: string | null }, day?: string,
): Promise<T> {
  if (patch.projectId !== null || !before.projectId) return patch
  const project = await getProject(before.projectId)
  if (!project || booksOf(projectDay(project)).year === (day ? booksOf(day) : CURRENT).year) return patch
  return { ...patch, projectId: before.projectId }
}
