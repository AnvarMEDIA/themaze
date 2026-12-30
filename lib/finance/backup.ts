/**
 * Copies of the books, the studio's (Finance) and the personal ones (MFC),
 * and putting one back.
 *
 * One format for the nightly copy, the copy taken before anything is
 * overwritten, and the file the owner downloads: whichever of them is at
 * hand, it can be restored.
 *
 * What is NOT in a copy: the finance password hash and the Telegram link
 * (its secret and the chat it is paired with). They live under keys of their
 * own that nothing here reads, so a copy in someone's Downloads folder opens
 * nothing, and a restore cannot log anyone out or unpair the bot.
 *
 * Server-only.
 */
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import { z } from 'zod'
import { localDataDir, readStoreStrict, updateStore } from '../store'
import { CURRENCIES, TRANSACTION_TYPES, type Currency, type TransactionType } from './types'

/** Bumped when the shape changes in a way a reader would need to know. 2: MFC joined. */
const COPY_VERSION = 2

export const COPY_REASONS = ['nightly', 'before-restore', 'before-rates'] as const
export type CopyReason = (typeof COPY_REASONS)[number]

/** The parts of a copy and where each one lives in the store. */
const STORED_AS = {
  settings:     'finance_settings',
  clients:      'finance_clients',
  projects:     'finance_projects',
  transactions: 'finance_transactions',
  recurring:    'finance_recurring',
  categories:   'mfc_categories',
  expenses:     'mfc_expenses',
} as const
export type Section = keyof typeof STORED_AS
const SECTIONS = Object.keys(STORED_AS) as Section[]

type Row = { id: string; [field: string]: unknown }
type Settings = { [field: string]: unknown }
/** What a copy holds. A part that is absent stays as it is on a restore. */
export type Books = { settings?: Settings | null } & Partial<Record<Exclude<Section, 'settings'>, Row[]>>

/* ── The file ─────────────────────────────────────────────────────────── */

/** Strictly: a part that could not be read must stop the copy, not go into it as empty. */
async function readBooks(): Promise<Books> {
  const values = await Promise.all(SECTIONS.map((s) => readStoreStrict<unknown>(STORED_AS[s], null)))
  return Object.fromEntries(SECTIONS.map((s, i) => [s, s === 'settings' ? values[i] : values[i] ?? []]))
}

function toFile(books: Books, reason: CopyReason | 'download'): string {
  const { settings, categories = [], expenses = [], ...finance } = books
  return JSON.stringify({
    version: COPY_VERSION,
    exportedAt: new Date().toISOString(),
    reason,
    counts: Object.fromEntries(
      SECTIONS.filter((s) => s !== 'settings').map((s) => [s, (books[s] as Row[] | undefined)?.length ?? 0]),
    ),
    settings: settings ?? null,
    ...finance,
    mfc: { categories, expenses },
  }, null, 2)
}

/** The books as they are now, as the file the owner downloads. */
export async function currentCopy(): Promise<string> {
  return toFile(await readBooks(), 'download')
}

/* What a restore relies on: enough to tell a copy from any other file, and a
 * whole one from a damaged one. No stricter than that. A row that has been on
 * the books for a year has to come back from a copy whatever is odd about it. */
const currency = z.enum([...CURRENCIES] as [Currency, ...Currency[]])
const amount = z.number().finite()
const rowsOf = <T extends z.ZodRawShape>(shape: T) => z.array(z.looseObject({ id: z.string().min(1), ...shape }))

const FileSchema = z.object({
  version: z.union([z.literal(1), z.literal(COPY_VERSION)]),
  settings: z.looseObject({ baseCurrency: currency }).nullable().optional(),
  clients:      rowsOf({ name: z.string() }),
  projects:     rowsOf({ title: z.string(), amount, currency }),
  transactions: rowsOf({ type: z.enum([...TRANSACTION_TYPES] as [TransactionType, ...TransactionType[]]), amount, currency, date: z.string() }),
  recurring:    rowsOf({ title: z.string(), amount, currency, startDate: z.string() }),
  mfc: z.object({
    categories: rowsOf({ name: z.string() }),
    expenses:   rowsOf({ amount, currency, date: z.string() }),
  }).optional(),
}).refine((f) => f.version === 1 || f.mfc, 'A copy of this version has MFC in it')

/** The books in a copy, or null when the file is not a whole copy of them. */
export function parseCopy(raw: unknown): Books | null {
  const parsed = FileSchema.safeParse(raw)
  if (!parsed.success) return null
  const { settings, clients, projects, transactions, recurring, mfc } = parsed.data
  return { settings, clients, projects, transactions, recurring, ...mfc } as Books
}

/* ── Where the copies are kept ────────────────────────────────────────── */

/* In the same Blob store as the data, under a name nobody can guess (see
 * lib/store on why that is the access control there). The names are shown only
 * behind the finance password: the site's own backup, which the admin password
 * alone can run, says no more than whether this one was made. */
const COPY_DIR = 'maze-backups/finance'

const onBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN
const localDir = () => path.join(localDataDir(), 'finance_backups')

export interface StoredCopy {
  name: string
  at: string
  reason: CopyReason
}

const NAME_RE = new RegExp(`^(\\d{4}-\\d{2}-\\d{2})T(\\d{2})(\\d{2})(\\d{2})-(${COPY_REASONS.join('|')})(-[A-Za-z0-9_-]+)?\\.json$`)

function describe(name: string): StoredCopy | null {
  const m = NAME_RE.exec(name)
  return m && { name, at: `${m[1]}T${m[2]}:${m[3]}:${m[4]}Z`, reason: m[5] as CopyReason }
}

async function keep(books: Books, reason: CopyReason): Promise<StoredCopy> {
  const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '')
  const file = `${stamp}-${reason}.json`
  const body = toFile(books, reason)
  if (!onBlob()) {
    fs.mkdirSync(localDir(), { recursive: true })
    fs.writeFileSync(path.join(localDir(), file), body, 'utf-8')
    return describe(file)!
  }
  const { put } = await import('@vercel/blob')
  const { pathname } = await put(`${COPY_DIR}/${file}`, body, {
    access: 'public', addRandomSuffix: true, allowOverwrite: false, contentType: 'application/json',
  })
  return describe(pathname.slice(COPY_DIR.length + 1))!
}

/** Save the books as they are now next to the other copies. */
export async function saveFinanceCopy(reason: CopyReason): Promise<StoredCopy> {
  return keep(await readBooks(), reason)
}

/** The stored copies' names and, on Blob, where each is read from. */
async function shelf(): Promise<Map<string, string>> {
  if (!onBlob()) {
    const names = fs.existsSync(localDir()) ? fs.readdirSync(localDir()) : []
    return new Map(names.map((n) => [n, path.join(localDir(), n)]))
  }
  const { list } = await import('@vercel/blob')
  const found = new Map<string, string>()
  let cursor: string | undefined
  do {
    const page = await list({ prefix: `${COPY_DIR}/`, cursor })
    for (const b of page.blobs) found.set(b.pathname.slice(COPY_DIR.length + 1), b.downloadUrl)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return found
}

/** Every stored copy, newest first. */
export async function listFinanceCopies(): Promise<StoredCopy[]> {
  return [...(await shelf()).keys()]
    .map(describe)
    .filter((c): c is StoredCopy => c !== null)
    .sort((a, b) => b.at.localeCompare(a.at))
}

/** A stored copy's file, or null when there is none by that name. */
export async function readFinanceCopy(name: string): Promise<string | null> {
  if (!describe(name)) return null
  const at = (await shelf()).get(name)
  if (!at) return null
  if (!onBlob()) return fs.readFileSync(at, 'utf-8')
  const res = await fetch(at, { cache: 'no-store' })
  if (!res.ok) throw new Error(`copy could not be read: ${res.status}`)
  return res.text()
}

/* ── Putting one back ─────────────────────────────────────────────────── */

/** The same value reads the same however its fields are ordered. */
function canonical(v: unknown): string {
  return JSON.stringify(v, (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value as object).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value) ?? 'null'
}

export interface SectionChange {
  section: Section
  now: number
  inCopy: number
  /** In the copy and not on the books: a restore brings them back. */
  added: number
  /** On the books and not in the copy: a restore takes them away. */
  removed: number
  changed: number
}

export interface RestorePreview {
  changes: SectionChange[]
  /** What the books are now, in a word. A restore is refused once that word is another. */
  state: string
}

function compare(section: Section, now: Books, copy: Books): SectionChange {
  const rows = (b: Books): Row[] => {
    const v = b[section]
    if (section !== 'settings') return (v as Row[]) ?? []
    if (!v) return []
    // When they were saved is not a difference anyone would restore for.
    const { updatedAt: _saved, ...settings } = v as Settings
    return [{ id: 'settings', ...settings }]
  }
  const before = new Map(rows(now).map((r) => [r.id, canonical(r)]))
  const after = new Map(rows(copy).map((r) => [r.id, canonical(r)]))
  let added = 0
  let changed = 0
  for (const [rowId, value] of after) {
    if (!before.has(rowId)) added += 1
    else if (before.get(rowId) !== value) changed += 1
  }
  const removed = [...before.keys()].filter((rowId) => !after.has(rowId)).length
  return { section, now: before.size, inCopy: after.size, added, removed, changed }
}

/** The parts a restore of this copy writes. */
const partsOf = (copy: Books) => SECTIONS.filter((s) => (s === 'settings' ? !!copy.settings : copy[s] !== undefined))

const stateOf = (books: Books) => createHash('sha256').update(canonical(books)).digest('hex').slice(0, 32)

/** What restoring this copy would do. Changes nothing. */
export async function previewRestore(copy: Books): Promise<RestorePreview> {
  const now = await readBooks()
  return { changes: partsOf(copy).map((s) => compare(s, now, copy)), state: stateOf(now) }
}

export type RestoreResult =
  | { ok: true; before: StoredCopy; restored: Section[] }
  /** Something was recorded after the preview: what was agreed to is no longer what would happen. */
  | { ok: false; reason: 'moved-on' }
  /** Some parts are back and some are not. Restoring again finishes it; `before` undoes it. */
  | { ok: false; reason: 'incomplete'; before: StoredCopy; restored: Section[] }

/** Make the books what this copy says, after saving them as they are. */
export async function restoreBooks(copy: Books, state: string): Promise<RestoreResult> {
  const now = await readBooks()
  if (stateOf(now) !== state) return { ok: false, reason: 'moved-on' }

  const before = await keep(now, 'before-restore')
  const restored: Section[] = []
  for (const section of partsOf(copy)) {
    const { added, removed, changed } = compare(section, now, copy)
    if (added + removed + changed === 0) continue
    try {
      await updateStore<unknown>(STORED_AS[section], null, () => copy[section])
    } catch (err) {
      console.error(`[finance-restore] "${section}" not written —`, err instanceof Error ? err.message : err)
      return { ok: false, reason: 'incomplete', before, restored }
    }
    restored.push(section)
  }
  return { ok: true, before, restored }
}
