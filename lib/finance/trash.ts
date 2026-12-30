/**
 * What was deleted from Finance and MFC, kept so that it can be put back.
 *
 * The copy is made BEFORE the row goes: if it cannot be, nothing is deleted.
 * It remembers which rows pointed at the deleted one too, because deleting a
 * client or a project unlinks them, and a client put back without its payments
 * is not put back.
 *
 * Server-only.
 */
import { v4 as uuid } from 'uuid'
import { deleteCategory, deleteExpense } from '../mfc/data'
import { readStoreStrict, updateStore } from '../store'
import { deleteClient, deleteProject, deleteRecurring, deleteTransaction } from './data'

const K_TRASH = 'finance_trash'

/** Enough to undo any slip; the nightly copies are for the rest. */
const KEPT = 50

type Row = { id: string; [field: string]: unknown }

interface Kind {
  store: string
  remove: (id: string) => Promise<boolean>
  /** The field other rows point at this one with, and where those rows are. */
  link?: string
  linkedFrom?: string[]
}

const KINDS = {
  transaction: { store: 'finance_transactions', remove: deleteTransaction },
  recurring:   { store: 'finance_recurring', remove: deleteRecurring },
  project: {
    store: 'finance_projects', remove: deleteProject,
    link: 'projectId', linkedFrom: ['finance_transactions', 'finance_recurring'],
  },
  client: {
    store: 'finance_clients', remove: deleteClient,
    link: 'clientId', linkedFrom: ['finance_projects', 'finance_transactions', 'finance_recurring'],
  },
  mfcExpense:  { store: 'mfc_expenses', remove: deleteExpense },
  mfcCategory: { store: 'mfc_categories', remove: deleteCategory, link: 'categoryId', linkedFrom: ['mfc_expenses'] },
} satisfies Record<string, Kind>
export type DeletedKind = keyof typeof KINDS

interface Deleted {
  id: string
  at: string
  kind: DeletedKind
  row: Row
  /** Rows that pointed at it, by the store they are in. */
  links: Record<string, string[]>
}

/** Delete a row and return the id to undo it by, or null when there is no such row. */
export async function deleteWithUndo(kind: DeletedKind, id: string): Promise<string | null> {
  const { store, remove, link, linkedFrom = [] }: Kind = KINDS[kind]
  const row = (await readStoreStrict<Row[]>(store, [])).find((r) => r.id === id)
  if (!row) return null

  const links: Deleted['links'] = {}
  for (const from of linkedFrom) {
    links[from] = (await readStoreStrict<Row[]>(from, [])).filter((r) => r[link!] === id).map((r) => r.id)
  }
  const kept: Deleted = { id: uuid(), at: new Date().toISOString(), kind, row, links }
  await updateStore<Deleted[]>(K_TRASH, [], (cur) => [kept, ...cur].slice(0, KEPT))

  return (await remove(id)) ? kept.id : null
}

/** Put a deleted row back, with everything that pointed at it. False when there is nothing to put back. */
export async function undoDelete(undoId: string): Promise<boolean> {
  const kept = (await readStoreStrict<Deleted[]>(K_TRASH, [])).find((d) => d.id === undoId)
  if (!kept) return false
  const { store, link }: Kind = KINDS[kept.kind]
  const { row } = kept

  await updateStore<Row[]>(store, [], (cur) => (cur.some((r) => r.id === row.id) ? cur : [...cur, row]))
  for (const [from, ids] of Object.entries(kept.links)) {
    if (ids.length === 0) continue
    const theirs = new Set(ids)
    // Only what is still without a link: one given another since keeps it.
    await updateStore<Row[]>(from, [], (cur) => cur.map((r) => (
      theirs.has(r.id) && !r[link!] ? { ...r, [link!]: row.id, updatedAt: new Date().toISOString() } : r
    )))
  }
  await updateStore<Deleted[]>(K_TRASH, [], (cur) => cur.filter((d) => d.id !== undoId))
  return true
}
