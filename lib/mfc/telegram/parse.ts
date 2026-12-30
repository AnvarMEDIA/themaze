/**
 * Turning "вчера такси 25к" into an expense.
 *
 * The point of recording spending from Telegram is that it takes less effort
 * than opening the app — so the grammar has to accept how a person actually
 * types, not a format they have to remember. Order is free, the category may
 * be written in either language, the amount may carry a suffix or a currency
 * sign, and anything left over becomes the note.
 *
 * Pure and client-safe: no store, no clock of its own. `today` is passed in,
 * because the server runs in UTC and the person typing does not.
 */
import { CURRENCY_META } from '../../finance/money'
import type { Currency } from '../../finance/types'
import type { MfcCategory } from '../types'

export interface ParsedExpense {
  amount: number
  currency: Currency
  date: string
  categoryId: string | null
  /** Which part of the text named the category, for the confirmation. */
  categoryName: string
  note: string
}

export type ParseFailure =
  | { ok: false; reason: 'empty' | 'no-amount' | 'bad-amount' | 'bad-date' | 'future-date' }
  /** A number no price in this currency can be: "кофе 15" in som. */
  | { ok: false; reason: 'too-small'; amount: number }
  /** Two or more numbers that could each be the price. */
  | { ok: false; reason: 'several'; amounts: number[] }
export type ParseResult = { ok: true; value: ParsedExpense } | ParseFailure

/** ё→е and one kind of apostrophe, so "Кафе" matches "кафе" and "so'm" "soʻm". */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[’ʻ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/* ── currency ───────────────────────────────────────────────────────────── */

/**
 * Anchored on purpose. An unanchored /сум/ swallows "сумка", and /м/ would
 * eat half the language — a currency is only recognised as a whole word, or
 * as a sign stuck to the number.
 */
const CURRENCY_WORDS: Array<[RegExp, Currency]> = [
  // \p{L}, not \w: JavaScript's \w is ASCII-only, so "доллар\w*" never
  // matched "долларов" and the amount was silently read as som.
  [/^(?:\$|usd|доллар\p{L}*|долл\.?|бакс\p{L}*)$/u, 'USD'],
  [/^(?:€|eur|евро)$/u, 'EUR'],
  [/^(?:₽|rub|руб\p{L}*)$/u, 'RUB'],
  [/^(?:сум|сума|сумов|сумм?ы|сўм|uzs|so'?m|sum)$/u, 'UZS'],
]

/** The same signs, where they can sit against the digits: "20$", "$20". */
const CURRENCY_SIGNS: Array<[RegExp, Currency]> = [
  [/^\$|\$$|usd$/u, 'USD'],
  [/^€|€$|eur$/u, 'EUR'],
  [/^₽|₽$|rub$/u, 'RUB'],
  [/сум$|сўм$|uzs$|so'?m$/u, 'UZS'],
]

/** What can stand BEFORE a number as its currency: a sign, not a word. In "доллары 500000" the dollars are the purchase. */
const LEADING_SIGN = /^(?:\$|€|₽|usd|eur|rub|uzs)$/u

/* ── multipliers ────────────────────────────────────────────────────────── */

const MULTIPLIERS: Array<[RegExp, number]> = [
  [/^(?:млн\.?|миллион\p{L}*|mln\.?|million|м|m|kk|кк)$/u, 1_000_000],
  [/^(?:тыс\.?|тысяч\p{L}*|тыщ\p{L}*|минг|ming|т|к|k)$/u, 1_000],
]

/** "5 м ткани 200 000": metres and tonnes as often as millions and thousands. */
const COULD_BE_A_UNIT = /^[мmт]$/u

const multiplierOf = (word: string): number | null =>
  MULTIPLIERS.find(([re]) => re.test(word))?.[1] ?? null

/* ── dates ──────────────────────────────────────────────────────────────── */

const DAY_WORDS: Array<[RegExp, number]> = [
  [/^(?:позавчера|поза)$/u, -2],
  [/^(?:вчера|вчерашн\p{L}*|yesterday|yday|kecha|кеча)$/u, -1],
  [/^(?:сегодня|today|bugun|бугун)$/u, 0],
  [/^(?:завтра|tomorrow|ertaga|эртага)$/u, 1],
  [/^послезавтра$/u, 2],
]

/** "5 сентября", "5 сен": the month as a word after the day. */
const MONTH_WORDS: RegExp[] = [
  /^янв(?:\.|аря)?$/u, /^фев(?:\.|раля)?$/u, /^мар(?:\.|та)?$/u, /^апр(?:\.|еля)?$/u,
  /^мая$/u, /^июн(?:\.|я)?$/u, /^июл(?:\.|я)?$/u, /^авг(?:\.|уста)?$/u,
  /^сен(?:\.|т\.?|тября)?$/u, /^окт(?:\.|ября)?$/u, /^ноя(?:\.|бря)?$/u, /^дек(?:\.|абря)?$/u,
]

const pad = (n: number) => String(n).padStart(2, '0')

/** Shift a calendar string by whole days without ever parsing it as local time. */
export function shiftDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** A calendar date that exists, or null: there is no 31 February. */
function realDate(year: number, month: number, day: number): string | null {
  const date = `${year}-${pad(month)}-${pad(day)}`
  const d = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date ? date : null
}

/** How far ahead a date without a year is still "soon" rather than last year's. */
const SOON_DAYS = 31

/**
 * A day and month with no year: the most recent one that has already
 * happened. "31.12" on 2 January means the day before yesterday, not eleven
 * months away. On 30 December it means tomorrow, not a year ago, and is
 * returned as such, for the caller to refuse.
 */
function withoutYear(month: number, day: number, today: string): string | null {
  const thisYear = Number(today.slice(0, 4))
  const candidate = realDate(thisYear, month, day)
  if (!candidate) return realDate(thisYear - 1, month, day)
  return candidate <= shiftDays(today, SOON_DAYS) ? candidate : realDate(thisYear - 1, month, day)
}

/** A written date: 5.09, 05.09.2026, 5/9, 2026-09-05. `invalid` for the shape of one that is not in the calendar. */
function parseWrittenDate(token: string, today: string): string | 'invalid' | null {
  const iso = token.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) return realDate(Number(iso[1]), Number(iso[2]), Number(iso[3])) ?? 'invalid'

  const dm = token.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{4}|\d{2}))?$/)
  if (!dm) return null
  const day = Number(dm[1])
  const month = Number(dm[2])
  // "12.50" is a price, not a month that does not exist.
  if (day < 1 || day > 31 || month < 1 || month > 12) return dm[3] ? 'invalid' : null

  if (dm[3]) {
    const y = Number(dm[3])
    return realDate(y < 100 ? 2000 + y : y, month, day) ?? 'invalid'
  }
  return withoutYear(month, day, today) ?? 'invalid'
}

/* ── amount ─────────────────────────────────────────────────────────────── */

/**
 * Read a number the way it was typed.
 *
 * A separator followed by exactly three digits is a thousands separator when
 * the currency has no minor unit — "25.000" and "25,000" are both 25,000 som,
 * because a fraction of a som does not exist and reading it as 25 would be a
 * thousandfold error on the one currency this is used in most. For a currency
 * with decimals the same text is 25.000 dollars, which it plainly is.
 */
export function readNumber(raw: string, currency: Currency): number | null {
  if (!/^\d[\d.,]*$/.test(raw)) return null

  const groups = raw.split(/[.,]/)
  if (groups.length === 1) return Number(groups[0])

  const last = groups[groups.length - 1]
  const head = groups.slice(0, -1).join('')
  const thousandsShaped = last.length === 3 && CURRENCY_META[currency].decimals === 0

  // More than one separator can only be thousands: 1.234.567.
  if (groups.length > 2 || thousandsShaped) {
    return /^\d+$/.test(head + last) ? Number(head + last) : null
  }
  const n = Number(`${head}.${last}`)
  return Number.isFinite(n) ? n : null
}

/* ── categories ─────────────────────────────────────────────────────────── */

interface CategoryMatch {
  id: string
  name: string
  /** Token indices the match consumed. */
  from: number
  to: number
}

/** A word short enough to appear by accident: "и", "вне", "net". */
const TOO_SHORT = 4

/** Split a category's keywords field: commas, semicolons or plain spaces. */
export function keywordList(raw: string | undefined): string[] {
  return norm(raw ?? '').split(/[,;]+|\s+/).map((w) => w.trim()).filter(Boolean)
}

/**
 * Which category the words name.
 *
 * Three ways in, because nobody types the category the way it is titled. The
 * full name ("кафе и еда вне") is the strongest signal; a single distinctive
 * word of it ("жильё" out of "Жильё и аренда") is the next; and the keywords
 * carry what people actually write — "такси", "кофе", "бензин" — which no
 * category is ever going to be called. The emoji works too, since it is one
 * tap away on a phone keyboard.
 *
 * Longest match wins, so a two-word name always beats one of its own words.
 */
function matchCategory(tokens: string[], categories: MfcCategory[]): CategoryMatch | null {
  const candidates: Array<{ id: string; label: string; words: string[] }> = []

  for (const c of categories) {
    if (c.archived) continue
    const labels = [c.name, c.nameRu].filter((s): s is string => Boolean(s?.trim()))
    const display = c.nameRu?.trim() || c.name

    for (const label of labels) {
      const words = norm(label).split(' ').filter(Boolean)
      if (words.length) candidates.push({ id: c.id, label, words })
      // Each distinctive word on its own.
      if (words.length > 1) {
        for (const w of words) {
          if (w.length >= TOO_SHORT) candidates.push({ id: c.id, label, words: [w] })
        }
      }
    }
    for (const kw of keywordList(c.keywords)) {
      candidates.push({ id: c.id, label: display, words: kw.split(' ').filter(Boolean) })
    }
    if (c.icon) candidates.push({ id: c.id, label: display, words: [c.icon] })
  }

  candidates.sort((a, b) => b.words.length - a.words.length || b.words[0].length - a.words[0].length)

  for (const cand of candidates) {
    for (let i = 0; i + cand.words.length <= tokens.length; i++) {
      const slice = tokens.slice(i, i + cand.words.length)
      if (slice.every((w, k) => w === cand.words[k])) {
        return { id: cand.id, name: cand.label, from: i, to: i + cand.words.length - 1 }
      }
    }
  }
  return null
}

/* ── one expense ────────────────────────────────────────────────────────── */

/** Below this no price in som is real, so a bare number is a count: "2 кофе", "iphone 15". */
const SMALLEST_SOM = 500

/** More than any purchase, and what the ledger's own form accepts. */
const LARGEST = 1e15

interface Amount {
  value: number
  currency: Currency
  /** Tokens it is written in. */
  from: number
  to: number
  /** Says itself that it is money: a currency, "к", "млн". */
  marked: boolean
  /** Written "5 м", "5 т": millions, unless something else is the price. */
  maybeUnit: boolean
}

/** Without the punctuation a word was typed with: "такси:" → "такси". */
const bare = (token: string) => token.replace(/^[("«]+|[)"»,;:!?]+$/g, '').replace(/(\p{L}{3,})\.$/u, '$1')

/**
 * Every number in the line that could be an amount, as it is written: with
 * its thousands or millions, and its currency. "15" of "iphone 15" is one
 * too; which of them is the price is decided afterwards.
 */
function readAmounts(tokens: string[], skip: Set<number>, base: Currency): Amount[] {
  const found: Amount[] = []
  for (let i = 0; i < tokens.length; i++) {
    if (skip.has(i)) continue
    let token = tokens[i]
    let currency: Currency | null = null
    if (/\d/.test(token)) {
      const sign = CURRENCY_SIGNS.find(([re]) => re.test(token))
      if (sign) { currency = sign[1]; token = token.replace(sign[0], '') }
    }
    const m = token.match(/^(\d[\d.,]*)(\p{L}*\.?)$/u)
    if (!m) continue

    let from = i
    let to = i
    let mult = 1
    let unit = ''
    if (m[2]) {
      const attached = multiplierOf(m[2])
      if (!attached) continue // "20th", "2шт", "5л": not an amount
      mult = attached
      unit = m[2]
    } else if (!currency && i + 1 < tokens.length && !skip.has(i + 1)) {
      const next = multiplierOf(tokens[i + 1])
      if (next) { mult = next; unit = tokens[i + 1]; to = i + 1 }
    }
    if (!currency && to + 1 < tokens.length) {
      const word = CURRENCY_WORDS.find(([re]) => re.test(tokens[to + 1]))
      if (word) { currency = word[1]; to += 1 }
    }
    if (!currency && i > 0 && !skip.has(i - 1) && LEADING_SIGN.test(tokens[i - 1])) {
      currency = CURRENCY_WORDS.find(([re]) => re.test(tokens[i - 1]))?.[1] ?? null
      if (currency) from = i - 1
    }

    // Before "млн" a point is a decimal point: 1.250 млн is a million and a
    // quarter. On its own "25.000" som is twenty-five thousand.
    const n = mult > 1 ? decimalOf(m[1]) : readNumber(m[1], currency ?? base)
    if (n === null || !Number.isFinite(n)) continue
    found.push({
      value: Math.round(n * mult * 100) / 100,
      currency: currency ?? base,
      from, to,
      marked: currency !== null || (mult > 1 && !COULD_BE_A_UNIT.test(unit)),
      maybeUnit: currency === null && COULD_BE_A_UNIT.test(unit),
    })
    i = to
  }
  return joinParts(found)
}

/** One separator is a decimal point, several can only be thousands. */
function decimalOf(raw: string): number | null {
  const groups = raw.split(/[.,]/)
  if (groups.some((g) => g === '')) return null
  return groups.length === 2 ? Number(groups.join('.')) : Number(groups.join(''))
}

/** "1 млн 200 тыс" is one amount said in two parts. */
function joinParts(amounts: Amount[]): Amount[] {
  const out: Amount[] = []
  for (const a of amounts) {
    const prev = out[out.length - 1]
    if (prev && prev.to + 1 === a.from && !(prev.maybeUnit && prev.to > prev.from) && prev.value >= 1_000_000 && prev.value % 1_000_000 === 0 &&
        a.marked && a.value >= 1_000 && a.value < 1_000_000 && a.value % 1_000 === 0) {
      out[out.length - 1] = { ...prev, value: prev.value + a.value, currency: a.currency, to: a.to, marked: true }
    } else out.push(a)
  }
  return out
}

/** A year reads like a small amount of som: "iphone 2024". */
const looksLikeYear = (a: Amount) => !a.marked && a.value >= 1990 && a.value <= 2099 && Number.isInteger(a.value)

/** Those of the numbers that can really be the price. */
function plausible(amounts: Amount[]): Amount[] {
  const marked = amounts.filter((a) => a.marked)
  if (marked.length > 0) return marked
  const all = amounts.filter((a) => a.currency !== 'UZS' || a.value >= SMALLEST_SOM)
  const sure = all.filter((a) => !a.maybeUnit)
  const priced = sure.length > 0 ? sure : all
  if (priced.length > 1) {
    const notYears = priced.filter((a) => !looksLikeYear(a))
    if (notYears.length > 0) return notYears
  }
  return priced
}

/** Which number is the price, or why none can be called that. */
function pickAmount(amounts: Amount[], tokens: string[]): Amount | ParseFailure {
  if (amounts.length === 0) {
    return { ok: false, reason: tokens.some((t) => /\d/.test(t)) ? 'bad-amount' : 'no-amount' }
  }
  // "5 м 200к": five metres for 200 thousand, or 5.2 million.
  const length = amounts.findIndex((a, i) => a.maybeUnit && a.to > a.from && amounts[i + 1]?.from === a.to + 1 && amounts[i + 1].marked)
  if (length >= 0) {
    const price = amounts[length + 1].value
    return { ok: false, reason: 'several', amounts: [price, amounts[length].value + price] }
  }
  const options = plausible(amounts)
  if (options.length === 0) return { ok: false, reason: 'too-small', amount: Math.max(...amounts.map((a) => a.value)) }

  // "1 млн 200": a million two hundred, or a million for 200 of something.
  const [first] = options
  const after = amounts.find((a) => a.from === first.to + 1)
  if (options.length === 1 && first.marked && first.value >= 1_000_000 && after && !after.marked && after.value >= 100 && after.value < 1_000) {
    return { ok: false, reason: 'several', amounts: [first.value, after.value] }
  }
  if (options.length === 1) return first
  // Where a coffee costs 4.50, "2 coffee 9" has no way to tell a count from a
  // price but size. In som the two are never close, and two prices are two
  // purchases: better asked than guessed.
  if (options.every((a) => !a.marked && a.currency !== 'UZS')) {
    return options.reduce((a, b) => (b.value > a.value ? b : a))
  }
  return { ok: false, reason: 'several', amounts: options.map((a) => a.value) }
}

const UNITS = /^(?:л|кг|г|гр|мл|см|км|м|шт|гб|мб|ч|час\p{L}*|мин|сот\p{L}*|kg|l|gb|x|х|%)\.?$/u

/**
 * Whether "4.5" is a number here rather than the 4th of May: a currency, a
 * multiplier or a unit after it says so.
 */
const isMeasured = (next: string | undefined): boolean =>
  next !== undefined &&
  (multiplierOf(next) !== null || UNITS.test(next) || CURRENCY_WORDS.some(([re]) => re.test(next)))

interface FoundDate { date: string; tokens: number[] }

function findDate(tokens: string[], today: string): FoundDate | 'invalid' | null {
  for (let i = 0; i < tokens.length; i++) {
    const word = DAY_WORDS.find(([re]) => re.test(tokens[i]))
    if (word) return { date: shiftDays(today, word[1]), tokens: [i] }

    const day = /^\d{1,2}$/.test(tokens[i]) ? Number(tokens[i]) : 0
    const month = day && i + 1 < tokens.length ? MONTH_WORDS.findIndex((re) => re.test(tokens[i + 1])) + 1 : 0
    if (day && month) {
      const date = withoutYear(month, day, today)
      return date ? { date, tokens: [i, i + 1] } : 'invalid'
    }

    // "$ 4.5", "1.5 л": the shape of a date, but not one.
    if (isMeasured(tokens[i + 1]) || (i > 0 && LEADING_SIGN.test(tokens[i - 1]))) continue
    const written = parseWrittenDate(tokens[i], today)
    if (written === 'invalid') return 'invalid'
    if (written) return { date: written, tokens: [i] }
  }
  return null
}

/** The words of a line: as they were typed, and as they are compared. */
function split(text: string): { typed: string[]; tokens: string[] } {
  const typed = text
    .replace(/^\s*\/(?:add|расход|трата)(?=\s|$)/iu, ' ')
    .replace(/\s+/g, ' ')
    // "такси-25000", "такси=25000": the sign belongs to neither.
    .replace(/(\p{L})\s*[-–—=]\s*(?=\d)/gu, '$1 ')
    // "25 000" is one number written the way money is written: a group of one
    // to three digits, then groups of exactly three. "iphone 15 12 000 000"
    // is 15 and twelve million, and "25000 500" is two numbers.
    .replace(/(?<![\d.,])\d{1,3}(?: \d{3})+(?!\d)/g, (n) => n.replace(/ /g, ''))
    .trim()
    .split(' ')
    .filter(Boolean)
  return { typed, tokens: typed.map((t) => bare(norm(t))) }
}

/**
 * One expense out of one line. `day` is the date it falls on when it names
 * none itself; `today` is what "вчера" counts from.
 */
export function parseExpenseMessage(
  text: string,
  categories: MfcCategory[],
  baseCurrency: Currency,
  today: string,
  day: string = today,
): ParseResult {
  const { typed, tokens } = split(text)
  if (tokens.length === 0) return { ok: false, reason: 'empty' }

  const used = new Set<number>()

  const dated = findDate(tokens, today)
  if (dated === 'invalid') return { ok: false, reason: 'bad-date' }
  dated?.tokens.forEach((i) => used.add(i))

  const amount = pickAmount(readAmounts(tokens, used, baseCurrency), tokens.filter((_, i) => !used.has(i)))
  if ('ok' in amount) return amount
  if (!(amount.value > 0) || amount.value > LARGEST) return { ok: false, reason: 'bad-amount' }
  for (let i = amount.from; i <= amount.to; i++) used.add(i)

  const date = dated?.date ?? day
  // Only what has been spent: a plan for tomorrow is not an expense, and
  // filing it under today would be wrong without a word.
  if (date > today) return { ok: false, reason: 'future-date' }

  /* category — from whatever words are left */
  const cat = matchCategory(tokens.map((t, i) => (used.has(i) ? '' : t)), categories)
  if (cat) for (let i = cat.from; i <= cat.to; i++) used.add(i)

  return {
    ok: true,
    value: {
      amount: amount.value,
      currency: amount.currency,
      date,
      categoryId: cat?.id ?? null,
      categoryName: cat?.name ?? '',
      // The note keeps the words as typed, only trimmed — it is the one field
      // a person reads back later.
      note: typed.filter((_, i) => !used.has(i)).join(' ').replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, '').slice(0, 500),
    },
  }
}

/* ── a whole message ────────────────────────────────────────────────────── */

export type ParsedLine = { text: string } & ParseResult

/** A line with a number in it that is not a date or a count: one that states a price. */
function statesPrice(line: string, base: Currency, today: string): boolean {
  const { tokens } = split(line)
  const dated = findDate(tokens, today)
  const skip = new Set(dated && dated !== 'invalid' ? dated.tokens : [])
  return plausible(readAmounts(tokens, skip, base)).length > 0
}

/** Several expenses in one line, "такси 25000, обед 40000", when every part has its own price. */
function parts(line: string, base: Currency, today: string): string[] {
  const split = line.split(/\s*[;+]\s*|,\s+/).filter(Boolean)
  return split.length > 1 && split.every((p) => /\p{L}/u.test(p) && statesPrice(p, base, today)) ? split : [line]
}

/** The date, when the line is nothing but one: "вчера:" above a list. */
function dateAlone(line: string, today: string): string | null {
  const { tokens } = split(line)
  const dated = findDate(tokens, today)
  return dated && dated !== 'invalid' && dated.tokens.length === tokens.length ? dated.date : null
}

/**
 * Every expense in a message: one to a line, or several in a line with commas
 * between them. A line without a price belongs to its neighbour ("обед" above
 * "45000", or a remark below), and a date alone at the top is the date of
 * everything under it.
 */
export function parseExpenses(
  text: string,
  categories: MfcCategory[],
  baseCurrency: Currency,
  today: string,
): ParsedLine[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return [{ text: '', ok: false, reason: 'empty' }]

  const heading = lines.length > 1 ? dateAlone(lines[0], today) : null
  const entries: string[] = []
  let waiting = ''
  for (const line of heading ? lines.slice(1) : lines) {
    if (statesPrice(line, baseCurrency, today)) {
      const [first, ...others] = parts(line, baseCurrency, today)
      entries.push(waiting ? `${waiting} ${first}` : first, ...others)
      waiting = ''
    } else if (entries.length > 0) entries[entries.length - 1] += ` ${line}`
    else waiting = waiting ? `${waiting} ${line}` : line
  }
  if (waiting) entries.push(waiting)

  return entries.map((entry) => ({
    text: entry,
    ...parseExpenseMessage(entry, categories, baseCurrency, today, heading ?? today),
  }))
}
