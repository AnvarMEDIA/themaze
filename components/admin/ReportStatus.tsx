'use client'

import { useSpeak } from '@/components/admin/lang'
import { Button, TILE, TILES, button, cx } from './ui'
import { tone as paint } from '@/lib/admin/theme'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import type { DigestRun } from '@/lib/digest'
import { LOCALE, type Say } from '@/lib/admin/lang'
import { useWords, type Words } from './stats/format'

/**
 * The dashboard's two status lines: does the daily report go out, and does
 * the site's own counter answer.
 *
 * The report line says whether it can arrive at all (bot and CRON_SECRET),
 * what the last run did, and offers to send it now. The counter line is a
 * real read of today's numbers, not a look at whether a variable is set: a
 * store that is configured but unreachable is exactly what this is for.
 */

interface RunsReply { cronSecretConfigured: boolean; telegramConfigured: boolean; runs: DigestRun[] }
interface TodayReply { days: Array<{ visitors: number; views: number; leads: number }>; online: number }

const TZ = 'Asia/Tashkent'

function why(reason: string | undefined, say: Say): string {
  if (!reason) return say('no reason was written down', 'причина не записана')
  if (reason === 'telegram_not_configured') return say('the bot is not set up', 'бот не настроен')
  if (reason === 'already_sent') return say('it was sent already', 'уже был отправлен')
  if (reason.startsWith('build_failed')) return say('the report could not be built: ', 'отчёт не собрался: ') + reason.replace(/^build_failed:\s*/, '')
  // lib/notify adds "(attempts: N)" when it tried more than once.
  const attempts = reason.match(/\(attempts: (\d+)\)$/)?.[1]
  if (reason.startsWith('timeout')) return say('Telegram did not answer in time', 'Telegram не ответил вовремя') + (attempts ? say(`, attempts: ${attempts}`, `, попыток: ${attempts}`) : '')
  return reason
}

function figures(c: DigestRun['counts'], { people, leads }: Words): string {
  if (!c) return ''
  return ` · ${people(c.visitors)} · ${leads(c.leads)}`
}

async function getJson<T>(url: string, say: Say): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' })
  const body = await res.json().catch(() => ({})) as T & { error?: string }
  if (!res.ok) throw new Error(body.error || say(`error ${res.status}`, `ошибка ${res.status}`))
  return body
}

type Tone = 'good' | 'warn' | 'bad' | 'wait'
const TONE: Record<Tone, { dot: string; mark: string }> = {
  good: { dot: paint('green'), mark: '✓' },
  warn: { dot: paint('yellow'), mark: '!' },
  bad:  { dot: paint('red'), mark: '✗' },
  wait: { dot: paint('step2'), mark: '·' },
}

function Line({ tone, title, children, actions }: { tone: Tone; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className={cx(TILE, 'flex flex-col gap-4 p-4')}>
      <div>
        <p className="flex items-start gap-2.5 text-[15px] leading-snug text-adm-ink">
          <span aria-hidden className="mt-[6px] h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[tone].dot }} />
          <span><span className="sr-only">{TONE[tone].mark} </span>{title}</span>
        </p>
        <div className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-adm-dim">{children}</div>
      </div>
      {actions && <div className="mt-auto flex flex-wrap justify-end gap-2">{actions}</div>}
    </div>
  )
}

export function ReportStatus() {
  const words = useWords()
  const { lang, say, fmt, people, views } = words
  const speak = useSpeak()
  const when = (iso: string) =>
    new Date(iso).toLocaleString(LOCALE[lang], { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
  const dayOf = (date: string) => words.day(date, date)
  const [runs, setRuns] = useState<RunsReply | null>(null)
  const [runsError, setRunsError] = useState('')
  const [today, setToday] = useState<TodayReply | null>(null)
  const [storeError, setStoreError] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [r, s] = await Promise.allSettled([
      getJson<RunsReply>('/api/cron/daily-digest?runs=1', speak),
      getJson<TodayReply>('/api/analytics/stats?period=today', speak),
    ])
    if (r.status === 'fulfilled') { setRuns(r.value); setRunsError('') }
    else setRunsError(r.reason instanceof Error ? r.reason.message : speak('it could not be read', 'не удалось прочитать'))
    if (s.status === 'fulfilled') { setToday(s.value); setStoreError('') }
    else setStoreError(s.reason instanceof Error ? s.reason.message : speak('it could not be read', 'не удалось прочитать'))
  }, [speak])

  useEffect(() => { void load() }, [load])

  const call = async (send: boolean) => {
    setBusy(true)
    try {
      // No date: the endpoint's default is the day that just ended, the one
      // the schedule sends, so the button and the schedule cannot disagree.
      const data = await getJson<{ sent?: boolean; preview?: string; reason?: string }>(
        `/api/cron/daily-digest${send ? '?send=1' : ''}`, say,
      )
      if (send) {
        if (data.sent) toast.success(say('The report is sent to Telegram', 'Отчёт отправлен в Telegram'))
        else toast.error(say(`Not sent: ${why(data.reason, say)}`, `Не отправлено: ${why(data.reason, say)}`))
        await load()
      } else {
        setPreview(data.preview ?? `(${why(data.reason, say)})`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('The request did not go through', 'Запрос не удался'))
    } finally {
      setBusy(false)
    }
  }

  const last = runs?.runs[0]
  const reportTone: Tone = !runs ? (runsError ? 'bad' : 'wait')
    : !runs.telegramConfigured ? 'bad'
    : last && !last.sent && last.via !== 'admin' ? 'bad'
    : !runs.cronSecretConfigured ? 'warn'
    : 'good'
  const reportTitle = !runs
    ? (runsError ? say('The day’s report: state not known', 'Статистика за день — состояние неизвестно') : say('The day’s report', 'Статистика за день'))
    : !runs.telegramConfigured ? say('The day’s report: not working', 'Статистика за день — не работает')
    : say('The day’s report: on schedule', 'Статистика за день — по расписанию')

  const day = today?.days[today.days.length - 1]

  return (
    <section className="rounded-adm-lg bg-adm-panel p-1" aria-labelledby="report-status-title">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-4 pt-3 sm:px-4 sm:pt-4">
        <h2 id="report-status-title" className="text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink">{say('Statistics and the daily report', 'Статистика и ежедневный отчёт')}</h2>
        <Link href="/login/stats" className={button('pill', 'text-[13px]')}>{say('Open statistics', 'Открыть статистику')}</Link>
      </div>

      <div className={`${TILES} lg:grid-cols-2`}>
        <Line
          tone={reportTone}
          title={reportTitle}
          actions={
            <>
              <Button look="calm" onClick={() => call(false)} disabled={busy}>{say('Show the text', 'Показать текст')}</Button>
              <Button onClick={() => call(true)} disabled={busy || (runs !== null && !runs.telegramConfigured)}>{say('Send now', 'Отправить сейчас')}</Button>
            </>
          }
        >
          {runsError && <p className="text-adm-red-ink">{say('The state is not known:', 'Не удалось узнать состояние:')} {runsError}</p>}
          {runs && !runs.telegramConfigured && (
            <p className="text-adm-red-ink">
              {say(
                'The bot is not set up: add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel → Settings → Environment Variables and redeploy.',
                'Бот не настроен: задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в Vercel → Settings → Environment Variables и сделайте redeploy.',
              )}
            </p>
          )}
          {runs?.telegramConfigured && (
            <p>
              {say(
                'Every day at 00:05 Tashkent time, for the day that just ended, to the same Telegram chat as the inquiries. If Telegram does not answer, the site tries three more times, and once more at 02:05 if the report has still not gone.',
                'Каждый день в 00:05 по Ташкенту — за прошедшие сутки, в тот же чат Telegram, что и заявки. Если Telegram не отвечает, сайт пробует ещё трижды, а в 02:05 — ещё раз, если отчёт за день так и не ушёл.',
              )}
            </p>
          )}
          {runs?.telegramConfigured && !runs.cronSecretConfigured && (
            <p className="text-adm-yellow-ink">
              {say(
                'CRON_SECRET is not set: the schedule is recognised by Vercel’s own mark. Set CRON_SECRET in Vercel to close the address of the report.',
                'CRON_SECRET не задан: расписание узнаётся по признаку Vercel. Задайте CRON_SECRET в Vercel, чтобы адрес отчёта был закрыт.',
              )}
            </p>
          )}
          {runs && (
            last ? (
              <p>
                {say('Last run:', 'Последний запуск:')} {when(last.at)} —{' '}
                {last.sent
                  ? <span className="text-adm-green-ink">{say('sent', 'отправлен')}</span>
                  : <span className="text-adm-red-ink">{say('not sent', 'не отправлен')} ({why(last.reason, say)})</span>}
                {' '}· {say('for', 'за')} {dayOf(last.date)}{figures(last.counts, words)}
              </p>
            ) : (
              <p>{say('No runs yet. The first is at 00:05 Tashkent time.', 'Запусков ещё не было. Первый — сегодня в 00:05 по Ташкенту.')}</p>
            )
          )}
        </Line>

        <Line
          tone={today ? 'good' : storeError ? 'bad' : 'wait'}
          title={storeError ? say('The site’s own counter: the store does not answer', 'Статистика — собственная: база не отвечает') : say('The site’s own counter', 'Статистика — собственная')}
        >
          {storeError && <p className="text-adm-red-ink">{storeError}</p>}
          {today && day && (
            <p>
              {say(
                `The store answers. Today ${people(day.visitors)}, ${views(day.views)} · on the site now: ${fmt(today.online)}`,
                `База отвечает. Сегодня ${people(day.visitors)}, ${views(day.views)} · сейчас на сайте ${fmt(today.online)}`,
              )}
            </p>
          )}
          {!today && !storeError && <p>{say('Checking…', 'Проверяем…')}</p>}
        </Line>
      </div>

      {preview !== null && (
        <pre className="mt-[3px] max-h-64 overflow-auto whitespace-pre-wrap rounded-adm bg-adm-card p-4 text-[12px] leading-relaxed text-adm-ink">
          {preview.replace(/<\/?[bi]>/g, '')}
        </pre>
      )}

      {runs && runs.runs.length > 1 && (
        <details className="mt-[3px] rounded-adm bg-adm-card px-4">
          <summary className="cursor-pointer select-none py-3 text-[13px] text-adm-soft transition-colors duration-150 hover:text-adm-ink">
            {say('Recent runs', 'Последние запуски')}
          </summary>
          <ul className="divide-y divide-adm-line pb-2">
            {runs.runs.slice(0, 7).map((r) => (
              <li key={r.at} className="flex items-baseline gap-3 py-2.5 text-[13px]">
                <span className={`shrink-0 ${r.sent ? 'text-adm-green-ink' : 'text-adm-red-ink'}`}>{r.sent ? '✓' : '✗'}</span>
                <span className="w-28 shrink-0 tabular-nums text-adm-soft">{when(r.at)}</span>
                <span className="w-16 shrink-0 text-adm-dim">{say('for', 'за')} {dayOf(r.date)}</span>
                <span className="min-w-0 truncate text-adm-dim">
                  {r.sent ? (r.via === 'admin' ? say('by the button', 'кнопкой') : say('on schedule', 'по расписанию')) : why(r.reason, say)}{figures(r.counts, words)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
