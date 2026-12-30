import { NextRequest, NextResponse } from 'next/server'
import { getEffectiveFinanceSettings } from '@/lib/finance/settings'
import { txBase, formatMoney } from '@/lib/finance/money'
import { locksFor } from '@/lib/finance/fxLock'
import { resolvePeriod } from '@/lib/finance/period'
import { buildMfcSummary } from '@/lib/mfc/summary'
import {
  listCategories, listExpenses, createExpenses, deleteExpense,
  updateExpense, updateCategory,
} from '@/lib/mfc/data'
import { parseExpenses, shiftDays, type ParseFailure, type ParsedExpense } from '@/lib/mfc/telegram/parse'
import {
  getTgConfig, patchTgConfig, linkCodeValid, markHandled, todayIn, botToken, type MfcTelegramConfig,
} from '@/lib/mfc/telegram/config'
import {
  answer, answerCallback, editMessage, confirmation, listConfirmation, helpText, notRecognised, skippedLines,
  dayReport, monthReport, categoriesList, ruDate, AnswerNotDelivered, type InlineButton,
} from '@/lib/mfc/telegram/bot'
import { keywordList, storedKeywords } from '@/lib/mfc/keywords'
import { MFC_DEFAULT_METHOD } from '@/lib/mfc/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/* ── the shape of what Telegram sends ───────────────────────────────────── */

interface TgChat { id: number; type: string }
interface TgMessage {
  message_id: number
  date: number
  chat: TgChat
  text?: string
  /** The words under a photo or a file. */
  caption?: string
  /** One of several photos sent together: the caption is on one of them. */
  media_group_id?: string
}
interface TgCallback {
  id: string
  data?: string
  message?: { message_id: number; chat: TgChat }
}
interface TgUpdate { update_id: number; message?: TgMessage; callback_query?: TgCallback }

/** Dealt with: Telegram will not bring this one again. */
const OK = () => NextResponse.json({ ok: true })
/** Not dealt with: Telegram brings it again, a little later. */
const AGAIN = () => NextResponse.json({ error: 'Try again' }, { status: 503 })

/** An id is passed to a button in eight characters; resolve it back. */
function byPrefix(rows: MfcExpense[], prefix: string): MfcExpense | null {
  const hits = rows.filter((e) => e.id.startsWith(prefix))
  // Two matches means the prefix is not an identity, and guessing which row to
  // delete is not a thing to do with someone's money.
  return hits.length === 1 ? hits[0] : null
}

const label = (c: MfcCategory) => `${c.icon} ${c.nameRu?.trim() || c.name}`

/** Buttons under a fresh entry: undo always, plus a category when none stuck. */
function entryButtons(row: MfcExpense, categories: MfcCategory[]): InlineButton[][] {
  const short = row.id.slice(0, 8)
  const rows: InlineButton[][] = []
  if (!row.categoryId) {
    const offer = categories.filter((c) => !c.archived).slice(0, 6)
    for (let i = 0; i < offer.length; i += 2) {
      rows.push(offer.slice(i, i + 2).map((c) => ({
        text: label(c),
        callback_data: `c:${short}:${c.id}`,
      })))
    }
  }
  rows.push([{ text: '🗑 Удалить', callback_data: `d:${short}` }])
  return rows
}

/**
 * Teach the category the word that was typed.
 *
 * Only a one-word note, and only a word made of letters: "вода" is worth
 * remembering, "обед с Аброром в четверг" is not a label for anything. Next
 * time that word alone will find the category, and the list stays editable
 * in the admin panel.
 */
async function learnKeyword(category: MfcCategory, note: string): Promise<void> {
  const word = note.trim().toLowerCase()
  if (!word || /\s/.test(word) || word.length < 3 || word.length > 24) return
  if (!/^[\p{L}\d'-]+$/u.test(word) || !/\p{L}/u.test(word)) return
  const known = keywordList(category.keywords)
  if (known.includes(word)) return
  await updateCategory(category.id, { keywords: storedKeywords([...known, word]) })
}

/* ── the webhook ────────────────────────────────────────────────────────── */

export async function POST(req: NextRequest) {
  // Strictly: a link that could not be read is not the same as no link, and
  // turning the message away for it would lose the message.
  let cfg: MfcTelegramConfig
  try {
    cfg = await getTgConfig({ strict: true })
  } catch (err) {
    console.error('[mfc-tg] link not read —', err instanceof Error ? err.message : 'unknown')
    return AGAIN()
  }

  // 1. It has to be Telegram. The secret is minted here and registered with
  //    setWebhook, so anyone else posting to this URL has nothing to send.
  if (!cfg.secret || req.headers.get('x-telegram-bot-api-secret-token') !== cfg.secret) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }
  if (!botToken()) return OK()

  const update = (await req.json().catch(() => null)) as TgUpdate | null
  if (!update || typeof update.update_id !== 'number') return OK()

  // 2. A redelivery must not file the same expense a second time. This is
  //    the quick check; the expenses themselves carry the message they came
  //    from (createExpenses), which holds even when this note was not kept.
  if (cfg.seen.includes(update.update_id)) return OK()

  if (update.callback_query) {
    await onCallback(update.callback_query, cfg)
    return OK()
  }
  return update.message ? onMessage(update.message, cfg, update.update_id) : OK()
}

/* ── messages ───────────────────────────────────────────────────────────── */

async function onMessage(msg: TgMessage, cfg: MfcTelegramConfig, updateId: number): Promise<NextResponse> {
  const text = (msg.text ?? msg.caption ?? '').trim()

  // 3. Private chats only. A group is a room of people, and this is one
  //    person's spending.
  if (msg.chat.type !== 'private') return OK()

  // 4. Pairing. Until a chat is claimed the bot answers nothing else, and it
  //    never says why — an unknown chat learns nothing about whether the code
  //    it guessed was close.
  if (!cfg.chatId) return pair(msg.chat.id, text, cfg)
  if (msg.chat.id !== cfg.chatId) return OK()

  // The person is told either way: that it is recorded, or that it is not.
  try {
    await handle(msg, text, cfg, updateId)
  } catch (err) {
    console.error('[mfc-tg] message not handled —', err instanceof Error ? err.message : 'unknown')
    if (err instanceof AnswerNotDelivered) return AGAIN()
    try {
      await answer(msg.chat.id, text.startsWith('/')
        ? '❌ <b>Не получилось.</b> База не ответила. Отправьте команду ещё раз через минуту.'
        : '❌ <b>Не записалось.</b> База не ответила. Отправьте сообщение ещё раз через минуту.')
    } catch {
      // Nothing recorded and nobody told: let Telegram bring it again.
      return AGAIN()
    }
  }

  await markHandled(updateId).catch((err) =>
    console.error('[mfc-tg] update not noted —', err instanceof Error ? err.message : 'unknown'))
  return OK()
}

async function pair(chatId: number, text: string, cfg: MfcTelegramConfig): Promise<NextResponse> {
  const code = text.match(/^\/link\s+(\S+)/i)?.[1]
  if (!code || !linkCodeValid(cfg, code)) return OK()
  try {
    const settings = await getEffectiveFinanceSettings()
    await patchTgConfig({
      chatId,
      linkedAt: new Date().toISOString(),
      linkCode: undefined,
      linkExpiresAt: undefined,
    })
    await answer(chatId, `🔗 <b>Подключено.</b>\n\n${helpText(settings.baseCurrency)}`)
  } catch (err) {
    console.error('[mfc-tg] pairing failed —', err instanceof Error ? err.message : 'unknown')
    return AGAIN()
  }
  return OK()
}

/** More than this many confirmations in a row is a flood; a longer list gets one. */
const ONE_BY_ONE = 5

async function handle(msg: TgMessage, text: string, cfg: MfcTelegramConfig, updateId: number): Promise<void> {
  const chatId = msg.chat.id
  if (!text) {
    // The rest of an album: its caption is on another photo.
    if (msg.media_group_id) return
    await answer(chatId, '🤔 <b>Не записал.</b> Понимаю только текст. Напишите трату словами: <code>такси 25000</code>')
    return
  }

  const [categories, settings] = await Promise.all([
    listCategories(), getEffectiveFinanceSettings({ strict: true }),
  ])
  const today = todayIn(cfg.timeZone)

  /* commands */
  const cmd = text.match(/^\/([a-z]+)/i)?.[1]?.toLowerCase()
  if (cmd && cmd !== 'add') {
    switch (cmd) {
      case 'link':
        await answer(chatId, '🔗 Уже подключено.'); return
      case 'cats':
      case 'categories':
        await answer(chatId, categoriesList(categories)); return
      case 'today':
        await sendDay(chatId, today, 'Сегодня'); return
      case 'yesterday': {
        const d = shiftDays(today, -1)
        await sendDay(chatId, d, ruDate(d)); return
      }
      case 'month':
        await sendMonth(chatId, today); return
      case 'undo':
        // Noted first, unlike everything else: done twice, it would take a
        // second expense with it.
        await markHandled(updateId)
        await undoLast(chatId); return
      default:
        await answer(chatId, helpText(settings.baseCurrency)); return
    }
  }

  /* free text — one expense, or several */
  const lines = parseExpenses(text, categories, settings.baseCurrency, today)
  const found: ParsedExpense[] = []
  const skipped: Array<{ text: string } & ParseFailure> = []
  for (const line of lines) {
    if (line.ok) found.push(line.value)
    else skipped.push(line)
  }
  if (found.length === 0) {
    await answer(chatId, skipped.length === 1
      ? notRecognised(skipped[0], settings.baseCurrency)
      : skippedLines(skipped, settings.baseCurrency))
    return
  }

  const locks = await locksFor(found)
  const inputs = found.map(({ amount, currency, date, categoryId, note }, i) => ({
    categoryId, amount, currency, date, note, method: MFC_DEFAULT_METHOD, ...(locks[i] ?? {}),
    source: `tg:${msg.message_id}:${msg.date}:${i}`,
  }))
  // Twice, if need be: a second go finds whatever the first one did save.
  const rows = await createExpenses(inputs).catch(() => createExpenses(inputs))

  const categoryOf = (row: MfcExpense) => categories.find((c) => c.id === row.categoryId)
  if (rows.length > ONE_BY_ONE) {
    await answer(chatId, listConfirmation(rows.map((row) => ({ row, category: categoryOf(row) })), today))
  } else {
    for (const row of rows) {
      await answer(
        chatId,
        confirmation(row, categoryOf(row), today, txBase(row, settings).value, settings.baseCurrency),
        entryButtons(row, categories),
      )
    }
  }
  if (skipped.length > 0) await answer(chatId, skippedLines(skipped, settings.baseCurrency))
}

/* ── reports ────────────────────────────────────────────────────────────── */

async function sendDay(chatId: number, date: string, title: string): Promise<void> {
  const [rows, categories, settings] = await Promise.all([
    listExpenses({ strict: true }), listCategories(), getEffectiveFinanceSettings({ strict: true }),
  ])
  const byId = new Map(categories.map((c) => [c.id, c]))
  const day = rows.filter((e) => e.date === date)
  const items = day.map((row) => ({
    row,
    category: row.categoryId ? byId.get(row.categoryId) : undefined,
    base: txBase(row, settings).value ?? 0,
  }))
  const total = items.reduce((s, i) => s + i.base, 0)
  await answer(chatId, dayReport(items, total, settings.baseCurrency, title))
}

async function sendMonth(chatId: number, today: string): Promise<void> {
  const [rows, categories, settings] = await Promise.all([
    listExpenses({ strict: true }), listCategories(), getEffectiveFinanceSettings({ strict: true }),
  ])
  // Resolved from the OWNER's today, not this process's — the month they are
  // living in is the one they are asking about.
  const [y, m, d] = today.split('-').map(Number)
  const period = resolvePeriod('month', new Date(y, m - 1, d, 12))
  const sum = buildMfcSummary(rows, categories, settings, period, new Date(y, m - 1, d, 12))
  const monthLabel = new Date(Date.UTC(y, m - 1, 1))
    .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  await answer(chatId, monthReport(
    sum.total,
    sum.dailyAverage,
    sum.categories.slice(0, 6).map((c) => ({
      name: c.nameRu?.trim() || c.name || 'без категории',
      icon: c.icon || '·',
      total: c.total,
      share: c.share,
    })),
    settings.baseCurrency,
    monthLabel,
  ))
}

async function undoLast(chatId: number): Promise<void> {
  const rows = await listExpenses({ strict: true })
  // listExpenses is newest-date-first, but "last recorded" is by entry time —
  // a row backdated to last week is still the one just typed.
  const last = [...rows].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0]
  if (!last) { await answer(chatId, 'Нечего удалять.'); return }
  await deleteExpense(last.id)
  await answer(chatId, `🗑 Удалено: ${formatMoney(last.amount, last.currency, { locale: 'ru-RU' })}` +
    `${last.note ? ` · ${last.note}` : ''}`)
}

/* ── buttons ────────────────────────────────────────────────────────────── */

async function onCallback(cb: TgCallback, cfg: MfcTelegramConfig): Promise<void> {
  try {
    await pressed(cb, cfg)
  } catch (err) {
    console.error('[mfc-tg] button failed —', err instanceof Error ? err.message : 'unknown')
    await answerCallback(cb.id, 'База не ответила. Нажмите ещё раз.')
  }
}

async function pressed(cb: TgCallback, cfg: MfcTelegramConfig): Promise<void> {
  const chatId = cb.message?.chat.id
  if (!chatId || chatId !== cfg.chatId) { await answerCallback(cb.id); return }

  const data = cb.data ?? ''
  const rows = await listExpenses({ strict: true })

  if (data.startsWith('d:')) {
    const row = byPrefix(rows, data.slice(2))
    if (!row) { await answerCallback(cb.id, 'Запись уже удалена'); return }
    await deleteExpense(row.id)
    await answerCallback(cb.id, 'Удалено')
    if (cb.message) await editMessage(chatId, cb.message.message_id, '🗑 <s>Удалено</s>')
    return
  }

  if (data.startsWith('c:')) {
    const [, prefix, categoryId] = data.split(':')
    const row = byPrefix(rows, prefix ?? '')
    if (!row) { await answerCallback(cb.id, 'Запись уже удалена'); return }

    const [categories, settings] = await Promise.all([listCategories(), getEffectiveFinanceSettings()])
    const category = categories.find((c) => c.id === categoryId)
    if (!category) { await answerCallback(cb.id, 'Категория не найдена'); return }

    const updated = await updateExpense(row.id, { categoryId: category.id })
    // The word that was not recognised is now worth remembering.
    await learnKeyword(category, row.note)
    await answerCallback(cb.id, label(category))
    if (cb.message && updated) {
      await editMessage(
        chatId,
        cb.message.message_id,
        confirmation(updated, category, todayIn(cfg.timeZone),
          txBase(updated, settings).value, settings.baseCurrency),
      )
    }
    return
  }

  await answerCallback(cb.id)
}
