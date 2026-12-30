import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { test } from '@playwright/test'
import { writeStore } from '../../lib/store'

/**
 * A place of their own for the finance tests that write: a temporary folder
 * instead of the project's data, and no network. Everything in it is made up.
 */

type Handler = (url: string, body: Record<string, unknown>) => Response | Promise<Response>

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** What the Central Bank answers about a day: the date it puts on the rates, and the dollar. */
export type BankDay = { published: string; usd: number } | 'empty' | 'down'

const ALL_KEYS = [
  'finance_settings', 'finance_clients', 'finance_projects', 'finance_transactions', 'finance_recurring',
  'finance_cbu', 'finance_cbu_archive', 'finance_trash', 'mfc_categories', 'mfc_expenses', 'mfc_telegram',
]
const EMPTY: Record<string, unknown> = { finance_settings: null, finance_cbu: null, finance_cbu_archive: {}, mfc_telegram: {} }

export function useFinanceSandbox() {
  const realFetch = globalThis.fetch
  const before = { dir: process.env.STORE_DEV_DIR, token: process.env.TELEGRAM_BOT_TOKEN }
  const state = {
    dir: '',
    bank: {} as Record<string, BankDay>,
    /** Days the bank was asked about, in order. */
    asked: [] as string[],
    telegram: (() => json({ ok: true, result: {} })) as Handler,
    /** What the bot sent, in order. */
    sent: [] as Array<{ method: string; body: Record<string, unknown> }>,
  }

  test.beforeEach(async () => {
    state.dir = mkdtempSync(path.join(tmpdir(), 'maze-finance-'))
    process.env.STORE_DEV_DIR = state.dir
    process.env.TELEGRAM_BOT_TOKEN = 'test'
    state.bank = {}
    state.asked = []
    state.sent = []
    state.telegram = () => json({ ok: true, result: {} })
    // Written rather than left out: the store remembers its last writes for a while.
    for (const key of ALL_KEYS) await writeStore(key, EMPTY[key] ?? (key in EMPTY ? null : []))

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      const cbu = /cbu\.uz\/.*\/all\/(\d{4}-\d{2}-\d{2})\//.exec(url)
      if (cbu) {
        state.asked.push(cbu[1])
        const day = state.bank[cbu[1]] ?? 'down'
        if (day === 'down') throw new Error('no answer')
        if (day === 'empty') return json([])
        const [y, m, d] = day.published.split('-')
        return json([{ Ccy: 'USD', Nominal: '1', Rate: String(day.usd), Date: `${d}.${m}.${y}` }])
      }
      const bot = /api\.telegram\.org\/bot[^/]+\/(\w+)/.exec(url)
      if (bot) {
        const body = JSON.parse(String(init?.body ?? '{}'))
        const res = await state.telegram(bot[1], body)
        if (res.ok) state.sent.push({ method: bot[1], body })
        return res
      }
      throw new Error(`unexpected request: ${url}`)
    }) as typeof fetch
  })

  test.afterEach(() => {
    globalThis.fetch = realFetch
    for (const [name, value] of [['STORE_DEV_DIR', before.dir], ['TELEGRAM_BOT_TOKEN', before.token]] as const) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
    rmSync(state.dir, { recursive: true, force: true })
  })

  return Object.assign(state, {
    /** What is really on disk under a key, whatever the store remembers. */
    stored: <T>(key: string): T => JSON.parse(readFileSync(path.join(state.dir, `${key}.json`), 'utf-8')) as T,
    /** From now on, saving under this key fails. */
    breakWrites(key: string) {
      rmSync(path.join(state.dir, `${key}.json`), { force: true })
      mkdirSync(path.join(state.dir, `${key}.json`))
    },
    repairWrites(key: string) {
      rmSync(path.join(state.dir, `${key}.json`), { recursive: true, force: true })
    },
  })
}
