import { readStore, updateStore } from './store'
import { briefLabels, getBriefContent } from './briefContent'
import { displayUrl, telegramUsername } from './internship'

/**
 * Outbound notifications for new contact-form inquiries.
 *
 * Configured with two environment variables (never stored in the KV store —
 * a bot token is a credential):
 *
 *   TELEGRAM_BOT_TOKEN  from @BotFather
 *   TELEGRAM_CHAT_ID    the chat/group/channel to post into
 *
 * Design rules, learned from the 30 July inquiry that nobody was told about:
 *  - Notifying must NEVER break or delay saving an inquiry. The caller saves
 *    first and treats a failure here as non-fatal.
 *  - It must not fail *silently*: every attempt returns a result the caller
 *    records on the inquiry, so a broken bot is visible in the admin panel
 *    instead of costing another lead.
 *  - It is awaited (with a short timeout) rather than fired-and-forgotten,
 *    because work started after a serverless response may never run.
 */

// Overridable so an end-to-end test can point the sender at a local stub and
// assert on what was actually sent. Unset everywhere else, which is Telegram.
// Read at each send, not once on load: a test sets it after other tests in
// the same process may already have loaded this module.
const api = () => process.env.TELEGRAM_API_BASE || 'https://api.telegram.org'
// How long one attempt may wait for Telegram, and the unit of the pauses
// between attempts. Overridable for the same reason as the API base: a test
// can have Telegram "not answer" without waiting real seconds.
const timeoutMs = () => Number(process.env.TELEGRAM_TIMEOUT_MS) || 6000
const pauseMs = () => Number(process.env.TELEGRAM_RETRY_PAUSE_MS) || 1000
/** Pauses before the 2nd, 3rd and 4th attempt, in pause units: 1 s, 3 s, 6 s. */
const BACKOFF = [1, 3, 6]
/** A 429 asking for a longer wait than this is reported, not waited out. */
const MAX_RETRY_AFTER_MS = 10_000
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Where a migrated chat id is remembered.
 *
 * Telegram changes a chat's id when a group is upgraded to a supergroup, and
 * the old id then answers every send with
 * `400: group chat was upgraded to a supergroup chat` — which is exactly how
 * this was found, by the daily report failing. The new id is in that same
 * reply, so the bot can learn it instead of going quiet until someone edits
 * an environment variable and redeploys.
 */
const CHAT_OVERRIDE_KEY = 'telegram_chat'

interface ChatOverride {
  /** The configured id this override was learned for. */
  from?: string
  /** The id Telegram told us to use instead. */
  chatId?: string
  migratedAt?: string
}

/**
 * The chat to post into: whatever is configured, unless Telegram has told us
 * that id moved.
 *
 * The override is keyed by the id it replaces, so changing TELEGRAM_CHAT_ID by
 * hand later wins immediately — a stale override must never outrank a
 * deliberate setting.
 */
async function resolveChatId(configured: string): Promise<string> {
  try {
    const o = await readStore<ChatOverride>(CHAT_OVERRIDE_KEY, {})
    return o.from === configured && o.chatId ? o.chatId : configured
  } catch {
    return configured
  }
}

export interface NotifyResult {
  ok: boolean
  /** Short reason, safe to persist and show in the admin UI. */
  error?: string
  /** False when the integration simply isn't set up yet. */
  configured: boolean
  /**
   * Set when the message had to follow a chat that moved. Surfaced so the new
   * id is visible where the failure was first seen, instead of only in a log.
   */
  migratedTo?: string
}

export function telegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID)
}

/** Escape the small set of characters Telegram's HTML parse mode cares about. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * One attempt at one chat id. `transient` marks a failure worth trying again:
 * no answer in time, no connection, Telegram's own 5xx, or 429 (with how long
 * it asked to wait). A refusal — bad token, chat not found, bot removed — is
 * not: the same message would be refused again.
 */
async function postMessage(token: string, chatId: string, html: string): Promise<
  { ok: true }
  | { ok: false; reason: string; migrateTo?: string; transient?: boolean; retryAfterMs?: number }
> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs())
  try {
    const res = await fetch(`${api()}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      cache: 'no-store',
      signal: ctrl.signal,
    })
    if (res.ok) return { ok: true }

    // Telegram explains failures in the body (bad token, bot not in chat,
    // wrong chat id…). Keep it short but specific enough to act on.
    const body = (await res.text().catch(() => '')).slice(0, 300)
    let reason = `${res.status}`
    let migrateTo: string | undefined
    let retryAfterMs: number | undefined
    try {
      const j = JSON.parse(body) as {
        description?: string
        parameters?: { migrate_to_chat_id?: number | string; retry_after?: number }
      }
      if (j.description) reason = `${res.status}: ${j.description}`
      const moved = j.parameters?.migrate_to_chat_id
      if (moved !== undefined && moved !== null) migrateTo = String(moved)
      if (typeof j.parameters?.retry_after === 'number') retryAfterMs = j.parameters.retry_after * 1000
    } catch { if (body) reason = `${res.status}: ${body}` }
    const transient = res.status >= 500 || res.status === 429
    return { ok: false, reason, migrateTo, transient, ...(retryAfterMs !== undefined ? { retryAfterMs } : {}) }
  } catch (err) {
    // No answer in time (the abort above) or no connection at all.
    const reason = err instanceof Error
      ? (err.name === 'AbortError' ? 'timeout' : err.message)
      : 'unknown error'
    return { ok: false, reason: reason.slice(0, 200), transient: true }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Send a message to the studio's chat.
 *
 * `attempts` is how many times a failure worth retrying (see postMessage) is
 * tried, with 1 s, 3 s and 6 s between, or as long as a 429 asks. One, the
 * default, for the form alerts, whose sender is waiting for the page to
 * answer; the daily report asks for four, since the report for 5 December
 * had one attempt, it timed out, and the day went unreported. A timed-out attempt may still have
 * reached the chat, so a retry can, rarely, deliver a message twice: for a
 * report that is the better failure.
 */
export async function sendTelegram(html: string, { attempts = 1 }: { attempts?: number } = {}): Promise<NotifyResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const configured = process.env.TELEGRAM_CHAT_ID
  if (!token || !configured) {
    return { ok: false, configured: false, error: 'not_configured' }
  }

  const chatId = await resolveChatId(configured)
  let first = await postMessage(token, chatId, html)
  let tried = 1
  while (!first.ok && first.transient && tried < attempts) {
    const wait = first.retryAfterMs ?? BACKOFF[Math.min(tried - 1, BACKOFF.length - 1)] * pauseMs()
    if (wait > MAX_RETRY_AFTER_MS) break
    console.warn(`[notify] Telegram attempt ${tried} of ${attempts} failed — ${first.reason}; trying again in ${wait} ms`)
    await sleep(wait)
    first = await postMessage(token, chatId, html)
    tried++
  }
  if (first.ok) {
    if (tried > 1) console.info(`[notify] Telegram delivered on attempt ${tried}`)
    return { ok: true, configured: true }
  }

  // A group that became a supergroup keeps working under a new id, and
  // Telegram hands that id back with the refusal. Follow it once, remember it,
  // and the next message goes straight there — rather than every alert failing
  // until someone notices and redeploys.
  if (first.migrateTo && first.migrateTo !== chatId) {
    const retry = await postMessage(token, first.migrateTo, html)
    if (retry.ok) {
      try {
        await updateStore<ChatOverride>(CHAT_OVERRIDE_KEY, {}, () => ({
          from: configured,
          chatId: first.migrateTo,
          migratedAt: new Date().toISOString(),
        }))
      } catch (err) {
        // The message went out; failing to write the note only costs one
        // wasted attempt next time.
        console.error('[notify] could not record the migrated chat id —', err)
      }
      console.warn(
        `[notify] chat ${configured} migrated to ${first.migrateTo}; delivered to the new id. `
        + 'Update TELEGRAM_CHAT_ID to make this permanent.',
      )
      return { ok: true, configured: true, migratedTo: first.migrateTo }
    }
    console.error('[notify] Telegram send failed after migration —', retry.reason)
    return { ok: false, configured: true, error: retry.reason }
  }

  // How many times it was tried goes with the reason, so "timeout" alone does
  // not read as a single slow moment when it was four.
  const reason = tried > 1 ? `${first.reason} (attempts: ${tried})` : first.reason
  console.error('[notify] Telegram send failed —', reason)
  return { ok: false, configured: true, error: reason }
}

export interface InquiryLike {
  name: string
  email: string
  phone?: string
  company?: string
  service?: string
  budget?: string
  message: string
}

/** Build the message posted to Telegram for a new inquiry. */
export function formatInquiry(i: InquiryLike, siteUrl: string): string {
  const e = escapeHtml
  const rows: string[] = [`👤 <b>${e(i.name)}</b>`]
  if (i.company?.trim()) rows.push(`🏢 ${e(i.company)}`)
  rows.push(`✉️ ${e(i.email)}`)
  if (i.phone?.trim())   rows.push(`📞 ${e(i.phone)}`)
  if (i.service?.trim()) rows.push(`🎯 ${e(i.service)}`)
  if (i.budget?.trim())  rows.push(`💰 ${e(i.budget)}`)

  return [
    '🔔 <b>Новая заявка с сайта</b>',
    '',
    rows.join('\n'),
    '',
    `💬 ${e(i.message)}`,
    '',
    `<a href="${e(siteUrl)}/admin/inquiries">Открыть в админке</a>`,
  ].join('\n')
}

/* ── Brief ───────────────────────────────────────────────────────────────
 * The brief form stores option IDs, not labels, and the server has no access
 * to the next-intl messages — so the IDs are resolved here for a readable
 * message.
 */

const STYLE_LABELS: Record<string, string> = {
  bold: 'Bold & Powerful', minimal: 'Minimal & Clean', playful: 'Playful & Friendly',
  classic: 'Classic & Timeless', tech: 'Technical & Modern', luxury: 'Luxurious & Premium',
  organic: 'Organic & Natural', abstract: 'Abstract & Expressive',
}
const COLOR_LABELS: Record<string, string> = {
  dark: 'Dark & Moody', light: 'Light & Clean', vibrant: 'Vibrant & Electric',
  earthy: 'Earthy & Warm', natural: 'Natural & Green', mono: 'Monochrome',
}
const SERVICE_LABELS: Record<string, string> = {
  branding: 'Branding', rebranding: 'Rebranding', identity: 'Visual Identity',
  naming: 'Naming', packaging: 'Packaging', 'ui-ux': 'UI / UX Design',
  print: 'Print & Packaging', motion: 'Motion Design', strategy: 'Brand Strategy',
  unsure: 'Not sure yet',
}

const truncate = (s: string, max: number) =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`

const resolveList = (ids: string[] | undefined, labels: Record<string, string>) =>
  (ids ?? []).map((id) => labels[id] ?? id).filter(Boolean).join(', ')

/** A brief's service ids as the alert words them ("Branding, Naming"), for the daily report too. */
export const briefServices = (ids: string[] | undefined, labels: Record<string, string> = SERVICE_LABELS): string =>
  resolveList(ids, { ...SERVICE_LABELS, ...labels })

/**
 * How the alert words a brief's options. The words are the admin's
 * (lib/briefContent), in English as the alerts always had them; the maps
 * above are what is left when they cannot be read.
 */
export interface BriefWords {
  services: Record<string, string>
  styles:   Record<string, string>
  colors:   Record<string, string>
}

const DEFAULT_WORDS: BriefWords = { services: SERVICE_LABELS, styles: STYLE_LABELS, colors: COLOR_LABELS }

export async function briefWords(): Promise<BriefWords> {
  try {
    const labels = briefLabels(await getBriefContent(), 'en')
    return {
      services: { ...SERVICE_LABELS, ...labels.services },
      styles:   { ...STYLE_LABELS, ...labels.styles },
      colors:   { ...COLOR_LABELS, ...Object.fromEntries(Object.entries(labels.palettes).map(([id, p]) => [id, p.label])) },
    }
  } catch (err) {
    console.warn('[notify] brief words unavailable, using the defaults', err)
    return DEFAULT_WORDS
  }
}

export interface BriefLike {
  name: string
  email?: string
  phone?: string
  company?: string
  website?: string
  services?: string[]
  description: string
  goals?: string
  audience?: string
  competitors?: string
  styles?: string[]
  colors?: string[]
  refLinks?: string
  timeline?: string
  budget?: string
  source?: string
  notes?: string
}

export function formatBrief(b: BriefLike, siteUrl: string, words: BriefWords = DEFAULT_WORDS): string {
  const e = escapeHtml
  const out: string[] = ['📋 <b>Новый бриф с сайта</b>', '']

  out.push(`👤 <b>${e(b.name)}</b>${b.company?.trim() ? ` — ${e(b.company)}` : ''}`)
  if (b.phone?.trim())   out.push(`📞 ${e(b.phone)}`)
  if (b.email?.trim())   out.push(`✉️ ${e(b.email)}`)
  if (b.website?.trim()) out.push(`🌐 ${e(b.website)}`)

  out.push('', '📦 <b>Проект</b>')
  const services = resolveList(b.services, words.services)
  if (services) out.push(`Услуги: ${e(services)}`)
  out.push(e(truncate(b.description, 1500)))
  if (b.goals?.trim())       out.push('', `<b>Цели:</b> ${e(truncate(b.goals, 500))}`)
  if (b.audience?.trim())    out.push(`<b>Аудитория:</b> ${e(truncate(b.audience, 400))}`)
  if (b.competitors?.trim()) out.push(`<b>Конкуренты:</b> ${e(truncate(b.competitors, 400))}`)

  const styles = resolveList(b.styles, words.styles)
  const colors = resolveList(b.colors, words.colors)
  if (styles || colors || b.refLinks?.trim()) {
    out.push('', '🎨 <b>Визуальное направление</b>')
    if (styles) out.push(`Стилистика: ${e(styles)}`)
    if (colors) out.push(`Цвета: ${e(colors)}`)
    if (b.refLinks?.trim()) out.push(`Референсы: ${e(truncate(b.refLinks, 500))}`)
  }

  if (b.timeline?.trim() || b.budget?.trim() || b.source?.trim() || b.notes?.trim()) {
    out.push('', '⏱ <b>Сроки и бюджет</b>')
    if (b.timeline?.trim()) out.push(`Сроки: ${e(b.timeline)}`)
    if (b.budget?.trim())   out.push(`Бюджет: ${e(b.budget)}`)
    if (b.source?.trim())   out.push(`Откуда узнали: ${e(b.source)}`)
    if (b.notes?.trim())    out.push(`Заметки: ${e(truncate(b.notes, 500))}`)
  }

  out.push('', `<a href="${e(siteUrl)}/admin/briefs">Открыть в админке</a>`)
  // Telegram caps a message at 4096 characters.
  return truncate(out.join('\n'), 3900)
}

/** Notify about a new brief. Never throws. */
export async function notifyNewBrief(b: BriefLike, siteUrl: string): Promise<NotifyResult> {
  try {
    return await sendTelegram(formatBrief(b, siteUrl, await briefWords()))
  } catch (err) {
    console.error('[notify] unexpected failure', err)
    return { ok: false, configured: telegramConfigured(), error: 'unexpected' }
  }
}

export interface InternApplicationLike {
  name:      string
  phone:     string
  email?:    string
  telegram?: string
  city?:     string
  portfolio: string
  about:     string
  locale?:   string
}

/** An internship application as a Telegram message. */
export function formatInternApplication(a: InternApplicationLike, siteUrl: string): string {
  const e = escapeHtml
  const out: string[] = ['🎓 <b>Заявка на стажировку</b>', '']

  out.push(`👤 <b>${e(a.name)}</b>${a.city?.trim() ? ` — ${e(a.city)}` : ''}`)
  out.push(`📞 ${e(a.phone)}`)
  const tg = telegramUsername(a.telegram)
  if (tg) out.push(`✈️ <a href="https://t.me/${tg}">@${tg}</a>`)
  else if (a.telegram?.trim()) out.push(`✈️ ${e(a.telegram)}`)
  if (a.email?.trim()) out.push(`✉️ ${e(a.email)}`)
  // The schema stores only parsed http(s) links; the quote is escaped as well,
  // because one left raw would end the attribute and Telegram would refuse
  // the whole message.
  out.push(`🎨 <a href="${e(a.portfolio).replace(/"/g, '&quot;')}">${e(truncate(displayUrl(a.portfolio), 80))}</a>`)

  out.push('', '<b>О себе</b>', e(truncate(a.about, 1500)))
  // Worth knowing before the first call: which language they wrote in.
  if (a.locale === 'en') out.push('', '<i>Заявка с английской версии сайта</i>')

  out.push('', `<a href="${e(siteUrl)}/admin/internship">Открыть в админке</a>`)
  return truncate(out.join('\n'), 3900)
}

/** Notify about a new internship application. Never throws. */
export async function notifyNewInternApplication(
  a: InternApplicationLike,
  siteUrl: string,
): Promise<NotifyResult> {
  try {
    return await sendTelegram(formatInternApplication(a, siteUrl))
  } catch (err) {
    console.error('[notify] unexpected failure', err)
    return { ok: false, configured: telegramConfigured(), error: 'unexpected' }
  }
}

/** Notify about a new inquiry. Never throws. */
export async function notifyNewInquiry(i: InquiryLike, siteUrl: string): Promise<NotifyResult> {
  try {
    return await sendTelegram(formatInquiry(i, siteUrl))
  } catch (err) {
    console.error('[notify] unexpected failure', err)
    return { ok: false, configured: telegramConfigured(), error: 'unexpected' }
  }
}
