/**
 * Exchange rates from the Central Bank of the Republic of Uzbekistan (CBU).
 *
 * CBU publishes an official JSON feed (updated on business days) at
 * https://cbu.uz/…/arkhiv-kursov-valyut/json/ — an array of rows where `Rate`
 * is the value of `Nominal` units of `Ccy` in UZS. We keep the value of ONE
 * unit in UZS, cache it in the KV store, and refresh when stale.
 *
 * Server-only (uses the store + outbound fetch). Fetching is best-effort:
 * on any failure we keep serving the last good cache (or fall back to the
 * user's manual rates upstream), so the dashboard never breaks when CBU is
 * briefly unreachable.
 */
import { readStore, updateStore, writeStore } from '../store'
import { shiftDay, siteDay } from '../stats/time'
import { CURRENCIES, type Currency } from './types'

const CACHE_KEY = 'finance_cbu'
const CBU_URL = 'https://cbu.uz/ru/arkhiv-kursov-valyut/json/'
const TRACKED = CURRENCIES.filter((c) => c !== 'UZS') // USD, EUR, RUB
const DEFAULT_MAX_AGE = 6 * 60 * 60 * 1000 // 6h — CBU updates about once/business day
const RETRY_BACKOFF = 15 * 60 * 1000 // don't re-hit CBU on every request if it just failed
const EPOCH = '1970-01-01T00:00:00.000Z'

export interface CbuCache {
  /** Value of 1 unit of the currency in UZS. */
  rates: Partial<Record<Currency, number>>
  fetchedAt: string
  /** Last time a live fetch was attempted (success or failure) — powers backoff. */
  lastAttemptAt?: string
}

interface CbuRow {
  Ccy?: string
  Rate?: string | number
  Nominal?: string | number
}

/**
 * Pure parser — extracts {currency: valuePerUnitInUZS} for the tracked
 * currencies. Kept separate from the network call so it can be unit-tested.
 */
export function parseCbuRows(rows: unknown): Partial<Record<Currency, number>> {
  const out: Partial<Record<Currency, number>> = {}
  if (!Array.isArray(rows)) return out
  for (const raw of rows as CbuRow[]) {
    const ccy = raw?.Ccy
    if (!ccy || !(TRACKED as string[]).includes(ccy)) continue
    const rate = Number(raw.Rate)
    const nominal = Number(raw.Nominal) || 1
    if (Number.isFinite(rate) && rate > 0) out[ccy as Currency] = rate / nominal
  }
  return out
}

async function fetchCbuLive(timeoutMs = 8000): Promise<Partial<Record<Currency, number>>> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(CBU_URL, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`CBU responded ${res.status}`)
    return parseCbuRows(await res.json())
  } finally {
    clearTimeout(timer)
  }
}

/* ── Historical rates ─────────────────────────────────────────────────────
 * CBU serves an archive at .../json/all/YYYY-MM-DD/. Rates published for a
 * given day are FIXED, so once a day is settled it is kept forever under its
 * own key and never asked for again.
 *
 * Not `finance_cbu_days`: that older key kept a day that was asked about
 * before the bank had published it as "no rate", for good.
 */

const DAY_KEY = 'finance_cbu_archive'
const MAX_LOOKBACK_DAYS = 7
/** How long an answer about a day that may still change is worth keeping. */
const UNSETTLED_FOR = 60 * 60 * 1000
/** Requests to the bank at one time. */
const AT_ONCE = 4

type Rates = Partial<Record<Currency, number>>

interface ArchiveDay {
  rates: Rates
  /** The date the bank itself puts on these rates, when it says. */
  published: string | null
  fetchedAt: string
}

/** The date on the tracked rows of a feed, "29.12.2026" → 2026-12-29. */
export function publishedOn(rows: unknown): string | null {
  if (!Array.isArray(rows)) return null
  let latest: string | null = null
  for (const row of rows as Array<{ Ccy?: string; Date?: string }>) {
    if (!row?.Ccy || !(TRACKED as string[]).includes(row.Ccy)) continue
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(row.Date ?? ''))
    if (!m) continue
    const day = `${m[3]}-${m[2]}-${m[1]}`
    if (!latest || day > latest) latest = day
  }
  return latest
}

async function fetchCbuOnDate(date: string, timeoutMs = 8000): Promise<ArchiveDay> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`https://cbu.uz/ru/arkhiv-kursov-valyut/json/all/${date}/`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`CBU responded ${res.status}`)
    const rows = await res.json()
    return { rates: parseCbuRows(rows), published: publishedOn(rows), fetchedAt: new Date().toISOString() }
  } finally {
    clearTimeout(timer)
  }
}

/** The bank's calendar: a day in Tashkent, whatever the server's clock is on. */
const bankDay = siteDay

/**
 * Whether what we hold about a day will never change: the bank put that very
 * date on it, or the question was asked when the day was well over. Anything
 * else may have been asked too early, and is asked again.
 */
function settled(day: string, entry: ArchiveDay): boolean {
  if (entry.published === day) return true
  return bankDay(new Date(entry.fetchedAt)) >= shiftDay(day, 2)
}

export interface DatedRates {
  /** Value of 1 unit in UZS, as published. */
  rates: Rates
  /** The day the rates were actually published — see the walk-back below. */
  date: string
}

/**
 * CBU rates as at each of the dates.
 *
 * The bank does not publish at weekends or on holidays, so a payment dated a
 * Sunday has no rate of its own. Accounting practice is to use the last rate
 * published on or before the date, so we walk back up to a week and report
 * which day the figure actually came from.
 *
 * The date itself is always asked about FIRST, and an earlier day is used only
 * when the bank answered that this one has none. Having some rate from last
 * week at hand is not a reason to use it: that is how a payment of the 29th
 * was once written down at the rate of the 22nd.
 *
 * Null for a date means the rate is unknown (the bank could not be reached, or
 * the day has not come yet): it must stay unknown rather than become a guess
 * written into the books. A date missing from the map was not reached before
 * `deadline` (a time in ms) and can be asked about again.
 */
export async function getCbuRatesForDates(
  dates: string[],
  deadline = Infinity,
): Promise<Map<string, DatedRates | null>> {
  const known = await readStore<Record<string, ArchiveDay>>(DAY_KEY, {})
  const fetched: Record<string, ArchiveDay> = {}
  const asked = new Map<string, Promise<ArchiveDay | null>>()

  const about = (day: string): Promise<ArchiveDay | null> => {
    const have = known[day]
    if (have && (settled(day, have) || Date.now() - Date.parse(have.fetchedAt) < UNSETTLED_FOR)) {
      return Promise.resolve(have)
    }
    let answer = asked.get(day)
    if (!answer) {
      answer = fetchCbuOnDate(day).then(
        (entry) => { fetched[day] = entry; return entry },
        (err) => {
          console.warn(`[cbu] no answer about ${day}:`, err instanceof Error ? err.message : err)
          return null
        },
      )
      asked.set(day, answer)
    }
    return answer
  }

  const today = bankDay()
  const rateFor = async (date: string): Promise<DatedRates | null> => {
    for (let i = 0; i <= MAX_LOOKBACK_DAYS; i++) {
      const day = shiftDay(date, -i)
      const entry = await about(day)
      if (!entry) return null
      const published = entry.published ?? day
      if (Object.keys(entry.rates).length > 0 && published <= date) {
        // A day still to come has a rate only if the bank dated it so already.
        if (date > today && published !== date) return null
        return { rates: entry.rates, date: published }
      }
      if (date > today) return null
    }
    return null
  }

  const out = new Map<string, DatedRates | null>()
  const queue = [...new Set(dates)].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && isRealDate(d))
  for (const d of dates) if (!queue.includes(d)) out.set(d, null)
  for (let i = 0; i < queue.length && Date.now() < deadline; i += AT_ONCE) {
    const batch = queue.slice(i, i + AT_ONCE)
    const rates = await Promise.all(batch.map(rateFor))
    batch.forEach((d, k) => out.set(d, rates[k]))
  }

  if (Object.keys(fetched).length > 0) {
    // Only a cache: failing to keep it must not lose the rates just found.
    await updateStore<Record<string, ArchiveDay>>(DAY_KEY, {}, (cur) => ({ ...cur, ...fetched }))
      .catch((err) => console.warn('[cbu] archive not kept:', err instanceof Error ? err.message : err))
  }
  return out
}

/** A calendar date that exists: 2026-02-31 has no rate, and never will. */
function isRealDate(date: string): boolean {
  const d = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date
}

/** CBU rates as at one date. See getCbuRatesForDates. */
export async function getCbuRatesOn(date: string): Promise<DatedRates | null> {
  return (await getCbuRatesForDates([date])).get(date) ?? null
}

/** Cached CBU rates, refreshing from the live feed when older than maxAgeMs. */
export async function getCbuRates(maxAgeMs = DEFAULT_MAX_AGE): Promise<CbuCache> {
  const cached = await readStore<CbuCache | null>(CACHE_KEY, null)
  const hasData = cached && Object.keys(cached.rates ?? {}).length > 0
  const fresh = hasData && Date.now() - new Date(cached!.fetchedAt).getTime() < maxAgeMs
  if (fresh) return cached!

  // Backoff: if a live fetch was just attempted and we still have no fresh data,
  // don't hammer CBU on every page load — serve what we have until the window
  // passes. (A manual "Refresh now" bypasses this via forceRefreshCbu.)
  if (
    cached?.lastAttemptAt &&
    Date.now() - new Date(cached.lastAttemptAt).getTime() < RETRY_BACKOFF
  ) {
    return cached
  }

  const { ok, cache } = await forceRefreshCbu(cached ?? undefined)
  void ok
  return cache
}

/** Force a live refresh (used by the "Refresh now" button and by getCbuRates). */
export async function forceRefreshCbu(prev?: CbuCache | null): Promise<{ ok: boolean; cache: CbuCache }> {
  const cached = prev ?? (await readStore<CbuCache | null>(CACHE_KEY, null))
  const nowIso = new Date().toISOString()
  try {
    const rates = await fetchCbuLive()
    if (Object.keys(rates).length === 0) throw new Error('no tracked rates in feed')
    const cache: CbuCache = { rates, fetchedAt: nowIso, lastAttemptAt: nowIso }
    await writeStore(CACHE_KEY, cache)
    return { ok: true, cache }
  } catch (err) {
    console.warn('[cbu] fetch failed:', err instanceof Error ? err.message : err)
    // Persist the attempt time so backoff kicks in; keep any prior good rates.
    const cache: CbuCache = {
      rates: cached?.rates ?? {},
      fetchedAt: cached?.fetchedAt ?? EPOCH,
      lastAttemptAt: nowIso,
    }
    await writeStore(CACHE_KEY, cache)
    return { ok: false, cache }
  }
}
