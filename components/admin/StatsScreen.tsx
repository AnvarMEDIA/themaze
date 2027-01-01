'use client'

import { useSpeak } from '@/components/admin/lang'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { LOCALE, word, type Say } from '@/lib/admin/lang'
import { conversion, mergeDays, subtractCounts, type StatsDay } from '@/lib/stats/model'
import { COUNTING_SINCE, PRESETS, comparesTotals, periodQuery, type Period } from '@/lib/stats/periods'
import type { StatsPayload } from '@/lib/stats/store'
import { DailyChart, HoursChart } from './stats/charts'
import { LEADS, PEOPLE, share, useWords, type Words } from './stats/format'
import { Breakdown, OnlineNow, PageName, Skeleton, Stat, countChange, pointsChange } from './stats/parts'
import { PeriodBar } from './stats/PeriodBar'

/**
 * Admin → Статистика: the site's own visitor numbers (lib/stats), read from
 * /api/analytics/stats.
 *
 * The period is read once when it is picked: today, yesterday, 7, 30 or 90
 * days, a year, or any span of dates. After that, every minute while the tab
 * is in front, only today's counters and "on the site now" are read; when
 * the period includes today they replace today's share of what is shown. The
 * numbers move without the page blinking, and a tab left open costs two
 * Redis commands a minute, not one per day of the period.
 *
 * The period is in the page's address, so a reload or a shared link opens
 * on the same numbers; the last preset picked is remembered in the browser
 * and is what the screen opens on next time.
 */

type Payload = StatsPayload

const DEFAULT: Period = { kind: 'preset', preset: '30' }
const TODAY: Period = { kind: 'preset', preset: 'today' }
/** localStorage: the preset last picked. Dates are not remembered: they go stale. */
const STORE_KEY = 'maze-admin-stats-period'

class LoadError extends Error {}

async function fetchStats(period: Period, say: Say): Promise<Payload> {
  let res: Response
  try {
    res = await fetch(`/api/analytics/stats?${periodQuery(period)}`, { cache: 'no-store' })
  } catch {
    throw new LoadError(say('The site did not answer. Check the connection and try again.', 'Нет связи с сайтом. Проверьте интернет и повторите.'))
  }
  const body = await res.json().catch(() => ({})) as Partial<Payload> & { error?: string }
  if (res.status === 401) throw new LoadError(say('You have been signed out. Sign in again.', 'Сессия админки закончилась — войдите заново.'))
  if (!res.ok || !Array.isArray(body.days) || !body.totals) {
    throw new LoadError(body.error || say(`Could not load the statistics (error ${res.status}).`, `Не удалось загрузить статистику (ошибка ${res.status}).`))
  }
  return body as Payload
}

const slim = ({ date, visitors, views: v, leads: l, newVisitors }: StatsDay): Payload['days'][number] =>
  ({ date, visitors, views: v, leads: l, newVisitors })

function leadKinds({ lang, say, fmt }: Words, kinds: Record<string, number>): string {
  const parts: string[] = []
  if (kinds.inquiry) parts.push(`${fmt(kinds.inquiry)} ${word(lang, kinds.inquiry, ['form', 'forms'], ['форма', 'формы', 'форм'])}`)
  if (kinds.brief) parts.push(`${fmt(kinds.brief)} ${word(lang, kinds.brief, ['brief', 'briefs'], ['бриф', 'брифа', 'брифов'])}`)
  return parts.length ? parts.join(' · ') : say('forms and briefs', 'формы и брифы')
}

/**
 * Whether a sticky bar is stuck: its sentinel, a line just above it, has
 * gone under the edge the bar sticks to. Follows the breakpoints, where the
 * bar's offset changes or it stops being sticky at all.
 */
function useStuck(sentinel: RefObject<HTMLElement>, bar: RefObject<HTMLElement>): boolean {
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const line = sentinel.current
    const el = bar.current
    if (!line || !el || typeof IntersectionObserver === 'undefined') return
    let observer: IntersectionObserver | null = null
    const watch = () => {
      observer?.disconnect()
      const style = window.getComputedStyle(el)
      if (style.position !== 'sticky') { setStuck(false); return }
      const top = parseFloat(style.top) || 0
      observer = new IntersectionObserver(
        ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top <= top),
        { rootMargin: `-${top}px 0px 0px 0px` },
      )
      observer.observe(line)
    }
    watch()
    const queries = ['(min-width: 640px)', '(min-width: 1024px)'].map((q) => window.matchMedia(q))
    queries.forEach((q) => q.addEventListener('change', watch))
    return () => { observer?.disconnect(); queries.forEach((q) => q.removeEventListener('change', watch)) }
  }, [sentinel, bar])
  return stuck
}

function RefreshIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={spinning ? 'motion-safe:animate-spin' : ''}>
      <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" />
      <path d="M13.5 2.5v2.6h-2.6" />
    </svg>
  )
}

export function StatsScreen({ initialPeriod, pageTitles }: {
  /** The period the page's address names, if it names one. */
  initialPeriod: Period | null
  /** Names for the pages that have one (a project's, an article's), by path. */
  pageTitles: Record<string, string>
}) {
  const words = useWords()
  const { lang, say, fmt, decimal, people, views, leads, weekday, day, range } = words
  const speak = useSpeak()
  const [period, setPeriod] = useState<Period>(initialPeriod ?? DEFAULT)
  // Without a period in the address, the one remembered in this browser is
  // looked up first; nothing is read, and no choice is shown as taken, until then.
  const [ready, setReady] = useState(initialPeriod !== null)
  const [data, setData] = useState<Payload | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState<Date | null>(null)
  // What is on screen, and which full read is the latest: a minute's update
  // must not land on top of a period picked while it was in flight.
  const shown = useRef<Payload | null>(null)
  const loading = useRef(false)
  const seq = useRef(0)
  const sentinel = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const stuck = useStuck(sentinel, bar)

  const show = useCallback((next: Payload) => {
    shown.current = next
    setData(next)
    setUpdated(new Date())
  }, [])

  const load = useCallback(async (p: Period) => {
    const id = ++seq.current
    loading.current = true
    setBusy(true)
    try {
      const next = await fetchStats(p, speak)
      if (id !== seq.current) return
      show(next)
      setError('')
    } catch (err) {
      if (id !== seq.current) return
      setError(err instanceof Error ? err.message : speak('Could not load the statistics.', 'Не удалось загрузить статистику.'))
    } finally {
      if (id === seq.current) { loading.current = false; setBusy(false) }
    }
  }, [show, speak])

  useEffect(() => {
    if (ready) return
    try {
      const stored = PRESETS.find((p) => p.id === window.localStorage.getItem(STORE_KEY))
      if (stored) setPeriod({ kind: 'preset', preset: stored.id })
    } catch { /* storage refused: the default period */ }
    setReady(true)
  }, [ready])

  useEffect(() => { if (ready) void load(period) }, [ready, period, load])

  // Every minute, while the tab is in front: today's counters and who is
  // here now. When the period includes today, today's old share of the
  // totals is taken out and the new one put in; otherwise only "on the site
  // now" changes.
  useEffect(() => {
    const refresh = async () => {
      const before = shown.current
      if (document.visibilityState !== 'visible' || loading.current || !before) return
      const id = seq.current
      try {
        const fresh = await fetchStats(TODAY, speak)
        if (id !== seq.current || shown.current !== before) return
        // Past midnight "today" is another day, and the period may have moved.
        if (fresh.today !== before.today) { void load(period); return }
        let next: Payload = { ...before, online: fresh.online, hour: fresh.hour }
        if (before.todayRow && fresh.todayRow) {
          const row = fresh.todayRow
          next = {
            ...next,
            days: before.days.map((d) => (d.date === row.date ? slim(row) : d)),
            totals: mergeDays([subtractCounts(before.totals, before.todayRow), row]),
            todayRow: row,
          }
        }
        show(next)
      } catch { /* what is on screen stays; the next minute tries again */ }
    }
    const timer = window.setInterval(refresh, 60_000)
    const onShow = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onShow)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [period, load, show, speak])

  const pick = (p: Period) => {
    try {
      window.history.replaceState(null, '', `${window.location.pathname}?${periodQuery(p)}`)
      if (p.kind === 'preset') window.localStorage.setItem(STORE_KEY, p.preset)
    } catch { /* the address or the storage refused: the period still changes */ }
    setPeriod(p)
  }

  const updatedAt = updated?.toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit', hour12: false })
  const upd = updatedAt && say(`updated at ${updatedAt}`, `обновлено в ${updatedAt}`)
  // Always with its year: the note is read for years to come.
  const since = day(COUNTING_SINCE, '0000')
  /** What a period's figures are held against, as it reads after "than". */
  const than = say('in the previous period', 'в предыдущем периоде')
  const t = data?.totals
  const rate = t ? conversion(t.leads, t.visitors) : 0
  const single = !!data && data.from === data.to
  // A period of one day, or one whose only counted day it is, has no days to
  // chart against each other: its hours are shown instead.
  const chartDay = !data ? null : single ? data.from : data.days.length === 1 ? data.days[0].date : null
  const sinceNote = data && data.from < COUNTING_SINCE
    ? say(`The counter started on ${since}: nothing was counted before that day, so there are no earlier numbers.`, `Счётчик работает с ${since}: до этого дня считать было нечем, поэтому раньше данных нет.`)
    : undefined
  // The period before, where the totals can fairly be compared with it.
  const before = data?.previous && comparesTotals(data.from, data.to, data.today) ? data.previous : null

  const meta: string[] = []
  if (data) {
    meta.push(single
      ? `${day(data.from, data.today)}, ${weekday(data.from)}${data.from === data.today ? say(' · the day is not over', ' · день ещё идёт') : ''}`
      : range(data.from, data.to, data.today))
    if (sinceNote && data.to >= COUNTING_SINCE) meta.push(say(`counted since ${since}`, `счёт идёт с ${since}`))
    if (before) {
      meta.push(say(`compared with ${range(before.from, before.to, data.today)}`, `сравнение с ${range(before.from, before.to, data.today)}`))
      if (data.to === data.today) meta.push(say('today is not over', 'сегодня неполный день'))
    }
  }

  return (
    <div>
      <header className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1">
        <h1 className="text-[26px] sm:text-[30px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{say('Statistics', 'Статистика')}</h1>
        <div className="mt-1.5"><OnlineNow count={data ? data.online : null} /></div>
        <p className="col-span-2 text-sm text-adm-dim">
          {say('Visitors, where they came from and how many requests they left, by the site’s own counter.', 'Посетители, откуда они пришли и сколько оставили заявок — по счётчику самого сайта.')}
        </p>
      </header>

      {/* From 640px up the period stays in reach while the page scrolls. */}
      <div ref={sentinel} aria-hidden className="h-px" />
      <div
        ref={bar}
        className={`z-30 -mx-3 px-3 py-2 sm:sticky sm:top-16 sm:-mx-4 sm:px-4 ${
          stuck ? 'bg-adm-page/90 backdrop-blur-md' : ''
        }`}
      >
        <PeriodBar
          period={period}
          ready={ready}
          range={data ? { from: data.from, to: data.to, today: data.today } : null}
          onPick={pick}
        />
      </div>

      {/* What can take the focus leaves room above itself, so that the bar never covers it. */}
      <div className="mt-1 space-y-2 [&_[tabindex]]:scroll-mt-28 [&_a]:scroll-mt-28 [&_button]:scroll-mt-28 [&_summary]:scroll-mt-28">
        <div className="flex min-h-8 items-center gap-x-3 text-[12px] text-adm-dim">
          <p className="min-w-0 flex-1">{meta.join(' · ')}</p>
          <p className="flex shrink-0 items-center gap-1 self-start">
            {/* On a phone the line is short of room: the time is in the button's hint there. */}
            <span role="status" className="hidden sm:inline">{busy && data ? say('updating…', 'обновляем…') : upd}</span>
            <button
              type="button"
              onClick={() => load(period)}
              disabled={busy || !ready}
              aria-label={say('Refresh', 'Обновить')}
              title={[say('Refresh', 'Обновить'), upd].filter(Boolean).join(' · ')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-adm-sm text-adm-dim outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-adm-ink/[0.06] hover:text-adm-ink focus-visible:ring-1 focus-visible:ring-adm-ink/40 active:scale-[0.97] disabled:opacity-50"
            >
              <RefreshIcon spinning={busy && !!data} />
            </button>
          </p>
        </div>

        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-adm-lg bg-adm-card adm-glow-red px-4 py-3 text-[13px] text-adm-red-ink">
            <span className="min-w-[200px] flex-1">{error}</span>
            <button
              type="button"
              onClick={() => load(period)}
              className="rounded-adm-sm border border-adm-red/40 px-3 py-1.5 text-[12px] font-medium text-adm-ink transition-[background-color,transform] duration-150 ease-out hover:bg-adm-red/15 active:scale-[0.97]"
            >
              {say('Try again', 'Повторить')}
            </button>
          </div>
        )}

        {!data && !error && <Skeleton />}

        {data && t && (
          <div className={`space-y-2 transition-opacity duration-200 ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
            {t.views === 0 && (
              <div className="rounded-adm-lg bg-adm-card adm-glow-yellow p-4 sm:p-5">
                <p className="text-[13px] font-medium text-adm-ink">
                  {data.to < COUNTING_SINCE ? say('There is nothing for this period', 'За этот период данных нет') : data.to === data.today ? say('No data yet', 'Данных пока нет') : say('No views in this period', 'За этот период просмотров нет')}
                </p>
                <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-adm-soft">
                  {data.to < COUNTING_SINCE
                    ? say(`The counter started on ${since}; earlier visits are not in it.`, `Счётчик работает с ${since} — более ранние визиты в него не попали.`)
                    : data.to === data.today
                      ? say(
                          'The counter is the site’s own and counts from the day it was set up; earlier visits will not appear. Open the site in another browser, where the panel is not open, and the first numbers will be here within a minute.',
                          'Счётчик собственный и начал считать с момента установки — прошлые визиты в него не попадут. Откройте сайт в другом браузере (где не открыта админка), и первые цифры появятся здесь в течение минуты.',
                        )
                      : say('The counter wrote nothing down on these days.', 'Счётчик за эти дни ничего не записал.')}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-[3px] rounded-adm-lg bg-adm-panel p-1 lg:grid-cols-4">
              <Stat
                label={say('Visitors', 'Посетители')}
                swatch={PEOPLE.color}
                value={fmt(t.visitors)}
                change={before ? countChange(words, t.visitors, before.visitors, than, people(before.visitors)) : undefined}
                hint={t.visitors ? `${share(Math.min(t.newVisitors, t.visitors), t.visitors)} ${say('new', 'новых')}` : undefined}
                hintTitle={t.visitors ? say(
                  `On the site for the first time: ${people(Math.min(t.newVisitors, t.visitors))} of ${fmt(t.visitors)}`,
                  `Впервые на сайте: ${people(Math.min(t.newVisitors, t.visitors))} из ${fmt(t.visitors)}`,
                ) : undefined}
              />
              <Stat
                label={say('Views', 'Просмотры')}
                value={fmt(t.views)}
                change={before ? countChange(words, t.views, before.views, than, views(before.views)) : undefined}
                hint={t.visitors ? `${decimal(Number((t.views / t.visitors).toFixed(1)))} ${say('per person', 'на человека')}` : undefined}
              />
              <Stat
                label={say('Requests', 'Заявки')}
                swatch={LEADS.color}
                value={fmt(t.leads)}
                change={before ? countChange(words, t.leads, before.leads, than, leads(before.leads)) : undefined}
                hint={leadKinds(words, t.leadKinds)}
              />
              <Stat
                label={say('Conversion', 'Конверсия')}
                value={`${decimal(rate)}%`}
                good={rate >= 1}
                change={before && before.visitors > 0 ? pointsChange(words, rate, conversion(before.leads, before.visitors), than) : undefined}
                hint={say('requests per 100 visitors', 'заявок на 100 посетителей')}
              />
            </div>

            {t.views > 0 && (
              <>
                {chartDay ? (
                  <HoursChart
                    hours={t.hours}
                    note={single ? undefined : sinceNote}
                    day={{
                      date: chartDay,
                      today: data.today,
                      nowHour: data.hour,
                      before: single && data.previous?.hours ? { date: data.previous.from, hours: data.previous.hours } : undefined,
                    }}
                  />
                ) : (
                  <DailyChart days={data.days} today={data.today} note={sinceNote} />
                )}

                <div className="grid gap-2 lg:grid-cols-2">
                  <Breakdown title={say('Channels', 'Каналы')} counts={t.channels} total={t.views} limit={8} label={words.channel} />
                  <Breakdown title={say('Sources', 'Источники')} counts={t.sources} total={t.views} limit={8} label={words.source} />
                  <Breakdown title={say('Pages', 'Страницы')} counts={t.pages} total={t.views} limit={10} label={(k) => <PageName path={k} titles={pageTitles} />} />
                  <Breakdown title={say('Campaigns', 'Кампании')} counts={t.campaigns} total={t.views} limit={8} empty={say('No visits with utm tags yet', 'Переходов с utm-метками пока не было')} />
                </div>

                {!chartDay && <HoursChart hours={t.hours} />}

                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <Breakdown title={say('Devices', 'Устройства')} counts={t.devices} total={t.views} limit={5} label={words.device} />
                  <Breakdown title={say('Countries', 'Страны')} counts={t.countries} total={t.views} limit={6} label={words.country} />
                  <Breakdown title={say('Browsers', 'Браузеры')} counts={t.browsers} total={t.views} limit={6} />
                  <Breakdown title={say('Language of the site', 'Язык сайта')} counts={t.locales} total={t.views} limit={3} label={words.siteLang} />
                </div>
              </>
            )}

            <p className="max-w-3xl px-1 pt-3 text-[12px] leading-relaxed text-adm-dim">
              {say(
                'The site counts these numbers itself, without outside services. Visitors are told apart by a temporary print that changes every night: neither the IP address nor the browser is kept anywhere, and visits of different days cannot be linked. So “Visitors” over a period is the sum of its days: whoever came on several days is counted on each of them. Bots, search robots and views from a browser with the panel open are not counted. Days and hours are Tashkent time.',
                'Эти цифры считает сам сайт, без внешних сервисов. Посетители различаются по временному отпечатку, который меняется каждую ночь: ни IP-адрес, ни браузер посетителя нигде не сохраняются, и связать визиты разных дней нельзя. Поэтому «Посетители» за период — сумма по дням: кто заходил в разные дни, учтён в каждом из них. Боты, поисковые роботы и просмотры из браузера, где открыта админка, не считаются. Сутки и часы — по Ташкенту.',
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
