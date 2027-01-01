/**
 * Universal JSON store with three backends, selected by env:
 *
 *   1. Postgres KV — when POSTGRES_URL (or any @vercel/postgres default
 *      env) is set. Uses a single `kv_store` table with a jsonb column.
 *      Durable across serverless instances and regions, atomic writes.
 *
 *   2. Vercel Blob — when BLOB_READ_WRITE_TOKEN is set (production
 *      default prior to Postgres).
 *
 *   3. Local filesystem — dev fallback, reads/writes data/*.json.
 *
 * Postgres takes priority when both Postgres and Blob are configured
 * so migrated sites transparently serve the new backend.
 */

import fs   from 'fs'
import path from 'path'
import { AsyncLocalStorage } from 'async_hooks'
import { revalidateTag } from 'next/cache'

const USE_POSTGRES =
  !!process.env.POSTGRES_URL ||
  !!process.env.POSTGRES_URL_NON_POOLING ||
  !!process.env.POSTGRES_PRISMA_URL
const USE_BLOB = !!process.env.BLOB_READ_WRITE_TOKEN

/* ── Read-your-writes cache ──────────────────────────────────────────────
 * Vercel Blob is eventually consistent: a read issued immediately after an
 * overwrite can still return the previous CDN copy, so the admin panel
 * looks like a save "didn't stick". We keep the value this instance just
 * wrote in memory for a short window and serve it on the next read.
 *
 * Only populated by writes, so a read-only (public) instance never serves
 * a cached value — it always hits the backend. Cross-instance staleness
 * self-heals after the TTL.
 */
const WRITE_CACHE_TTL = 12_000 // ms
const writeCache = new Map<string, { data: unknown; ts: number }>()

/* ── Per-key write serialisation ─────────────────────────────────────────
 * Concurrent read-modify-write sequences (reorder + create + delete) would
 * clobber each other — last write wins, the other change is lost.
 * updateStore() chains them per key so each sees the previous one's result.
 */
const writeChains = new Map<string, Promise<unknown>>()

/* ── Postgres (lazy-loaded) ──────────────────────────────────────────── */

type VercelSql = typeof import('@vercel/postgres')['sql']

let sqlPromise: Promise<VercelSql> | null = null
let tableReady = false

async function getSql(): Promise<VercelSql> {
  if (!sqlPromise) {
    sqlPromise = import('@vercel/postgres').then((m) => m.sql)
  }
  return sqlPromise
}

async function ensureTable() {
  if (tableReady) return
  const sql = await getSql()
  await sql`
    CREATE TABLE IF NOT EXISTS kv_store (
      key         text PRIMARY KEY,
      value       jsonb NOT NULL,
      updated_at  timestamptz NOT NULL DEFAULT now()
    )
  `
  tableReady = true
}

/* ── Public API ──────────────────────────────────────────────────────── */

/**
 * Where the local backend keeps its files. STORE_DEV_DIR points it elsewhere,
 * so a test can write without touching the project's own data.
 */
export function localDataDir(): string {
  return process.env.STORE_DEV_DIR || path.join(process.cwd(), 'data')
}

function localPath(name: string) {
  return path.join(localDataDir(), `${name}.json`)
}

/* ── Blob object naming ──────────────────────────────────────────────────
 * Vercel Blob only supports public objects, so the URL itself is the access
 * control: we write with `addRandomSuffix: true` to make it unguessable
 * rather than at a predictable `maze-data/<key>.json` anyone could fetch.
 * This store holds credentials (MFA secret, finance password hash), contact
 * PII and the finance ledger, so a guessable path would publish all of it.
 * (`app/api/backup/route.ts` already uses this same mitigation.)
 *
 * Reads don't need the exact name — `list()` is server-side and authorised
 * by the token — so we match the key by prefix and take the newest object.
 */
const BLOB_DIR = 'maze-data'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Matches `maze-data/<name>.json` (legacy) and `maze-data/<name>-<suffix>.json`. */
export function isBlobForKey(pathname: string, name: string): boolean {
  return new RegExp(`^${escapeRe(BLOB_DIR)}/${escapeRe(name)}(-[A-Za-z0-9_-]+)?\\.json$`).test(pathname)
}

/** The backend could not be read: different from "nothing stored yet". */
export class StoreReadError extends Error {}

/* A request without an answer the Blob client repeats ten times, each wait
 * twice the last: a quarter of an hour, with a visitor or a build waiting. */
const BLOB_PATIENCE = 10_000 // ms, for a listing and the file together

class NoAnswer extends Error {}

async function inTime<T>(ms: number, ask: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const stop = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => { stop.abort(); fail(new NoAnswer(`no answer in ${ms / 1000} s`)) }, ms)
  })
  try {
    return await Promise.race([ask(stop.signal), late])
  } finally {
    clearTimeout(timer)
  }
}

async function newestInBlob<T>(name: string, fallback: T, signal: AbortSignal): Promise<T> {
  const { list } = await import('@vercel/blob')
  const { blobs } = await list({ prefix: `${BLOB_DIR}/${name}`, abortSignal: signal })
  // Prefix-match can catch neighbouring keys, so filter exactly; a write
  // leaves exactly one object, but take the newest if a cleanup lagged.
  const mine = blobs.filter((b) => isBlobForKey(b.pathname, name))
  if (mine.length === 0) return readLocal(name, fallback)
  const newest = mine.reduce((a, b) =>
    new Date(b.uploadedAt).getTime() > new Date(a.uploadedAt).getTime() ? b : a,
  )
  // Never a cached copy. For a page that is kept, Next sees to that itself
  // (nothing inside unstable_cache is cached twice), and asking for it
  // here would fail the page: "Dynamic server usage: no-store fetch".
  const res = await fetch(newest.downloadUrl, forKeeps.getStore() ? { signal } : { signal, cache: 'no-store' })
  // A CDN 404/500 returns an HTML body — without this check the JSON parse
  // error is what surfaces, and callers can't tell "absent" from "broken".
  if (!res.ok) throw new Error(`blob read failed: ${res.status}`)
  return await res.json() as T
}

/**
 * The newest stored copy of `name` from Blob, or `fallback` (or the bundled
 * seed file) when nothing is stored yet. Throws StoreReadError when the store
 * could not be read.
 *
 * A failed read is tried again with a fresh listing. Every write puts a new
 * copy and deletes the old ones, so a read that listed just before a write
 * can be left holding the address of a copy that is gone (403/404); the next
 * listing has the new one.
 */
async function readBlob<T>(name: string, fallback: T): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await inTime(BLOB_PATIENCE, (signal) => newestInBlob(name, fallback, signal))
    } catch (err) {
      lastError = err
      if (err instanceof NoAnswer) break
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
    }
  }
  throw new StoreReadError(`Blob read failed for "${name}": ${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

/**
 * The stored value, for reading. When the backend cannot be read this falls
 * back to the seed file or `fallback`, so a page still renders; a CHANGE must
 * never be built on that fallback, which is why updateStore reads strictly.
 */
export async function readStore<T>(name: string, fallback: T): Promise<T> {
  return readStoreFrom(name, fallback, false)
}

/**
 * The stored value, or StoreReadError when the store could not be read:
 * for a value that is to be written somewhere else for good, where the
 * fallback would pass for the real thing.
 */
export async function readStoreStrict<T>(name: string, fallback: T): Promise<T> {
  return readStoreFrom(name, fallback, true)
}

// The last value read from the backend by readStoreOrLast, per key.
const lastRead = new Map<string, unknown>()

/**
 * The stored value; when the backend cannot be read, the last one this
 * instance read; with neither, StoreReadError. Never the seed file: for
 * published content, where the seed's samples would pass for the real thing
 * and a missing item would look deleted.
 */
export async function readStoreOrLast<T>(name: string, fallback: T): Promise<T> {
  try {
    const value = await readStoreFrom(name, fallback, true)
    lastRead.set(name, value)
    return value
  } catch (err) {
    if (!(err instanceof StoreReadError) || !lastRead.has(name) || forKeeps.getStore()) throw err
    console.warn(`[store] ${err.message} — serving the last value read`)
    return lastRead.get(name) as T
  }
}

/* ── Reads for pages that are kept ───────────────────────────────────────
 * The public pages are built once and served from the CDN until something
 * they show changes (lib/published). What goes into them has to be what is
 * stored: not this instance's own last write, which another instance may
 * have overtaken since, and never the seed file or an empty list standing in
 * for a store that did not answer. Such a page would be served for minutes.
 */
const forKeeps = new AsyncLocalStorage<true>()

/** Runs `read` with every store read inside it taken from the backend, or failing. */
export const readForKeeps = <T>(read: () => Promise<T>): Promise<T> => forKeeps.run(true, read)

/** What the public pages show. A write to any of these rebuilds the pages that use it. */
export const PUBLIC_KEYS = [
  'portfolio', 'settings', 'team', 'partners', 'testimonials', 'homestats',
  'worldmap', 'internship_settings', 'service-covers', 'briefcontent', 'posts', 'seo',
] as const
export type PublicKey = (typeof PUBLIC_KEYS)[number]

/** The tag of the pages and the cached reads that use this key. */
export const storeTag = (name: PublicKey) => `store:${name}`

/** After a write: the pages that show it are to be built anew. */
function announce(name: string): void {
  if (!(PUBLIC_KEYS as readonly string[]).includes(name)) return
  try {
    revalidateTag(storeTag(name as PublicKey))
  } catch {
    // Outside a request (a script, a test) there are no pages to rebuild.
  }
}

async function readStoreFrom<T>(name: string, fallback: T, strictly: boolean): Promise<T> {
  const keep   = forKeeps.getStore() === true
  const strict = strictly || keep

  // Read-your-writes: serve the value this instance just wrote, bypassing
  // any Blob/CDN propagation lag.
  const cached = keep ? undefined : writeCache.get(name)
  if (cached && Date.now() - cached.ts < WRITE_CACHE_TTL) {
    return cached.data as T
  }

  if (USE_POSTGRES) {
    try {
      await ensureTable()
      const sql = await getSql()
      const { rows } = await sql<{ value: unknown }>`
        SELECT value FROM kv_store WHERE key = ${name} LIMIT 1
      `
      if (rows.length === 0) {
        // Seed from bundled local file if present — nice for first boot.
        return readLocal(name, fallback)
      }
      return rows[0].value as T
    } catch (err) {
      console.warn(`[store] Postgres read failed for "${name}"`, err)
      if (keep) throw new StoreReadError(`Postgres read failed for "${name}"`)
      // fall through to Blob / local
    }
  }

  if (USE_BLOB) {
    try {
      return await readBlob(name, fallback)
    } catch (err) {
      if (strict) throw err
      console.warn(`[store] ${err instanceof Error ? err.message : err}`)
      return readLocal(name, fallback)
    }
  }

  return readLocal(name, fallback)
}

export async function writeStore<T>(name: string, data: T): Promise<void> {
  await write(name, data)
  announce(name)
}

async function write<T>(name: string, data: T): Promise<void> {
  // Populate the read-your-writes cache before the (possibly slow /
  // eventually-consistent) backend write so an immediate re-read is fresh.
  writeCache.set(name, { data, ts: Date.now() })
  try {
    await writeBackend(name, data)
  } catch (err) {
    // Not saved after all: kept here, it would be read back as if it were.
    writeCache.delete(name)
    throw err
  }
}

async function writeBackend<T>(name: string, data: T): Promise<void> {
  if (USE_POSTGRES) {
    try {
      await ensureTable()
      const sql = await getSql()
      await sql`
        INSERT INTO kv_store (key, value, updated_at)
        VALUES (${name}, ${JSON.stringify(data)}::jsonb, now())
        ON CONFLICT (key)
        DO UPDATE SET value = EXCLUDED.value, updated_at = now()
      `
      return
    } catch (err) {
      console.warn(`[store] Postgres write failed for "${name}"`, err)
      // fall through
    }
  }

  if (USE_BLOB) {
    const { put, list, del } = await import('@vercel/blob')
    const { url } = await put(`${BLOB_DIR}/${name}.json`, JSON.stringify(data, null, 2), {
      access:          'public',
      addRandomSuffix: true,  // unguessable URL — this store holds secrets/PII
      allowOverwrite:  false,
      contentType:     'application/json',
    })
    // Drop superseded copies, including any legacy predictable-path object
    // from before the random suffix — that one is publicly enumerable.
    try {
      const { blobs } = await list({ prefix: `${BLOB_DIR}/${name}` })
      const stale = blobs.filter((b) => isBlobForKey(b.pathname, name) && b.url !== url)
      if (stale.length) await del(stale.map((b) => b.url))
    } catch (err) {
      console.warn(`[store] Blob cleanup failed for "${name}"`, err)
    }
    return
  }

  fs.writeFileSync(localPath(name), JSON.stringify(data, null, 2), 'utf-8')
}

function readLocal<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(localPath(name), 'utf-8')) as T
  } catch {
    return fallback
  }
}

/**
 * Atomic read-modify-write for a store key.
 *
 * Calls for the same key are serialised in-process: each `mutator` runs
 * only after the previous update for that key has fully settled, so two
 * concurrent operations (e.g. a debounced reorder landing while a create
 * is in flight) can't clobber each other's changes.
 *
 * @returns the new value produced by `mutator`.
 */
export async function updateStore<T>(
  name: string,
  fallback: T,
  mutator: (current: T) => T | Promise<T>,
): Promise<T> {
  const run = async (): Promise<T> => {
    // Strict: if the stored value cannot be read, the change fails rather
    // than being applied to an empty default and saved over everything. A
    // read that failed this way once wrote the statistics over with a single
    // day, and the same would have emptied the requests or the briefs.
    const current = await readStoreFrom<T>(name, fallback, true)
    const next    = await mutator(current)
    await writeStore(name, next)
    return next
  }

  // Chain after any in-flight update for this key — run() executes whether
  // the previous one resolved or rejected.
  const prev   = writeChains.get(name) ?? Promise.resolve()
  const result = prev.then(run, run)

  // Keep the chain alive but swallow its errors so one failure doesn't
  // poison subsequent updates.
  writeChains.set(name, result.then(() => {}, () => {}))
  return result
}

