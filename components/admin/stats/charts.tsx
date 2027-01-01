'use client'

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { tone } from '@/lib/admin/theme'
import { peakHour } from '@/lib/stats/model'
import { weekBuckets, type Bucket, type DayFigures } from '@/lib/stats/periods'
import { shiftDay } from '@/lib/stats/time'
import { LEADS, PEOPLE, REFERENCE, card, cardTitle, hh, niceScale, useWords } from './format'
import { smooth } from '../charts'
import { ChangeChip, countChange } from './parts'

/**
 * The statistics screen's charts, in plain HTML: a charting library would
 * outweigh the page for two charts.
 */

interface Series { name: string; color: string; lift: string }

export function Legend({ items }: { items: Array<{ name: string; color: string; kind?: 'box' | 'tick' }> }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-adm-soft">
      {items.map((s) => (
        <li key={s.name} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={s.kind === 'tick' ? 'h-[2px] w-3 rounded-full' : 'h-2 w-2 rounded-full border-[1.5px]'}
            style={s.kind === 'tick' ? { background: s.color } : { borderColor: s.color }}
          />
          {s.name}
        </li>
      ))}
    </ul>
  )
}

/**
 * Columns, each a stack of the series' values from the baseline up, with a
 * tooltip that follows the pointer across the whole column (not just its
 * painted pixels) and the same readout from the keyboard: the chart is one
 * stop, the arrows move between columns. `marks` is an earlier value per
 * column, drawn as a tick across it.
 */
export function ColumnChart({ columns, series, marks, lines = false, height = 160, xLabels, tip, describe, label }: {
  columns: Array<{ key: string; values: number[] }>
  series: Series[]
  marks?: number[]
  /** A line per series, each from the baseline, instead of stacked columns. */
  lines?: boolean
  height?: number
  /** Which columns get a label under the axis, and what it says. */
  xLabels: Array<{ index: number; text: string }>
  tip: (index: number) => ReactNode
  /** The same readout as plain text, for screen readers. */
  describe: (index: number) => string
  label: string
}) {
  const { axisTick } = useWords()
  const [active, setActive] = useState<number | null>(null)
  const plot = useRef<HTMLDivElement>(null)
  const liveId = useId()
  const n = columns.length
  const scale = niceScale(Math.max(0, ...columns.map((c) => (lines ? Math.max(...c.values) : c.values.reduce((s, v) => s + v, 0))), ...(marks ?? [])))

  const pick = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = plot.current?.getBoundingClientRect()
    if (!box || box.width === 0) return
    setActive(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * n))))
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (step) { e.preventDefault(); setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1) + step))) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(n - 1) }
    else if (e.key === 'Escape') setActive(null)
  }

  const at = active === null ? null : ((active + 0.5) / n) * 100
  return (
    <div>
      <div className="flex">
        {/* Y axis: a few clean values, a hairline each. */}
        <div aria-hidden className="relative w-10 shrink-0 text-[11px] tabular-nums text-adm-dim" style={{ height }}>
          {scale.ticks.map((v) => (
            <span key={v} className="absolute right-2 translate-y-1/2 leading-none" style={{ bottom: `${(v / scale.top) * 100}%` }}>{axisTick(v)}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden className="absolute inset-x-0 top-0" style={{ height }}>
            {scale.ticks.map((v) => (
              <div key={v} className="absolute inset-x-0 h-px bg-adm-ink/[0.06]" style={{ bottom: `${(v / scale.top) * 100}%` }} />
            ))}
          </div>
          <div
            ref={plot}
            tabIndex={0}
            role="group"
            aria-label={label}
            aria-describedby={liveId}
            onPointerMove={pick}
            onPointerDown={pick}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }}
            onFocus={() => setActive((i) => i ?? n - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={onKey}
            className={`relative flex items-end ${n > 45 ? 'gap-px' : 'gap-[2px]'} touch-pan-y rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-adm-ink/40`}
            style={{ height }}
          >
            {lines && (
              <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                {at !== null && <line x1={at} x2={at} y1="0" y2="100" stroke={tone('ink', 0.3)} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />}
                {series.map((s, k) => (
                  <path
                    key={s.name}
                    d={smooth(columns.map((c, i) => [((i + 0.5) / n) * 100, 100 - ((c.values[k] ?? 0) / scale.top) * 100]))}
                    fill="none" stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            )}
            {lines && series.map((s, k) => {
              // The one being read; otherwise the last, where the line ends.
              const i = active ?? n - 1
              return (
                <span
                  key={s.name}
                  aria-hidden
                  className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full border-2 bg-adm-panel"
                  style={{ left: `${((i + 0.5) / n) * 100}%`, bottom: `${((columns[i]?.values[k] ?? 0) / scale.top) * 100}%`, borderColor: s.color }}
                />
              )
            })}
            {!lines && columns.map((c, i) => {
              const top = c.values.reduce((last, v, s) => (v > 0 ? s : last), -1)
              const mark = marks?.[i] ?? 0
              return (
                // Reversed: the first series sits on the baseline, the next on top of it.
                <div key={c.key} className="relative flex h-full min-w-0 flex-1 flex-col-reverse items-center">
                  {c.values.map((v, s) => v > 0 && (
                    <div
                      key={s}
                      className={`w-full max-w-[40px] shrink-0 border-t-2 ${s === top ? 'rounded-t-[5px]' : ''}`}
                      style={{
                        height: `max(${s === 0 ? 2 : 3}px, ${(v / scale.top) * 100}%)`,
                        // The surface gap between stacked segments, none off the baseline.
                        marginBottom: c.values.slice(0, s).some((below) => below > 0) ? 2 : 0,
                        borderColor: series[s].color,
                        background: `linear-gradient(to bottom, color-mix(in srgb, ${series[s].color} ${active === i ? 62 : 38}%, transparent), color-mix(in srgb, ${series[s].color} ${active === i ? 22 : 7}%, transparent))`,
                      }}
                    />
                  ))}
                  {mark > 0 && (
                    // Ringed in the surface colour, so it reads where it crosses a column.
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-1/2 h-[2px] w-full max-w-[44px] -translate-x-1/2 rounded-full"
                      style={{ bottom: `calc(${(mark / scale.top) * 100}% - 1px)`, background: REFERENCE, boxShadow: `0 0 0 1px ${tone('panel')}` }}
                    />
                  )}
                </div>
              )
            })}
            {active !== null && at !== null && (
              <div
                aria-hidden
                className={`pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-adm bg-adm-pill px-3.5 py-2.5 text-[12px] shadow-adm-lg ${
                  at < 18 ? '' : at > 82 ? '-translate-x-full' : '-translate-x-1/2'
                }`}
                style={{ left: `${at}%` }}
              >
                {tip(active)}
              </div>
            )}
          </div>
          <div aria-hidden className="relative mt-2 h-3 text-[11px] tabular-nums text-adm-dim">
            {xLabels.map(({ index, text }) => {
              const edge = index === 0 ? 'left-0' : index === n - 1 ? 'right-0' : '-translate-x-1/2'
              return (
                <span
                  key={index}
                  className={`absolute whitespace-nowrap leading-none ${edge}`}
                  style={index === 0 || index === n - 1 ? undefined : { left: `${((index + 0.5) / n) * 100}%` }}
                >
                  {text}
                </span>
              )
            })}
          </div>
        </div>
      </div>
      <p id={liveId} className="sr-only" aria-live="polite">{active === null ? '' : describe(active)}</p>
    </div>
  )
}

/** A tooltip row: a short stroke of the series colour, the value first, then what it is. */
function TipRow({ color, value, name }: { color?: string; value: string; name: string }) {
  return (
    <p className="flex items-center gap-2 leading-5">
      <span aria-hidden className="h-[2px] w-3 rounded-full" style={{ background: color ?? 'transparent' }} />
      <span className="font-medium text-adm-ink tabular-nums">{value}</span>
      <span className="text-adm-dim">{name}</span>
    </p>
  )
}

/** The chart's numbers as a table: every value readable without hovering. */
function TableView({ head, rows }: { head: string[]; rows: Array<Array<string | number>> }) {
  const { say, fmt } = useWords()
  return (
    <details className="mt-4">
      <summary className="w-fit origin-left cursor-pointer select-none rounded text-[12px] text-adm-dim outline-none transition-[color,transform] duration-150 ease-out hover:text-adm-ink focus-visible:ring-1 focus-visible:ring-adm-ink/40 active:scale-[0.97]">
        {say('Show as a table', 'Показать таблицей')}
      </summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-adm bg-adm-card">
        <table className="w-full text-[12px] tabular-nums">
          <thead className="sticky top-0 bg-adm-card text-adm-dim">
            <tr>{head.map((h, i) => <th key={h} className={`whitespace-nowrap px-3 py-2 font-medium ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-adm-line text-adm-ink">
            {rows.map((r) => (
              <tr key={String(r[0])}>
                {r.map((v, i) => <td key={i} className={`whitespace-nowrap px-3 py-1.5 ${i ? 'text-right' : ''}`}>{typeof v === 'number' ? fmt(v) : v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

/**
 * People per day, the day's requests on top. Past 92 days a column is a
 * calendar week instead: a year of days would be columns a pixel wide.
 * `days` are the counted days of the period; `note` says so when the period
 * began before the counter did.
 */
export function DailyChart({ days, today, note }: { days: DayFigures[]; today: string; note?: string }) {
  const { say, fmt, day, range, weekday, weekdayShort, people, views, viewsWord, leads, leadsWord } = useWords()
  const weekly = days.length > 92
  const cols: Bucket[] = weekly
    ? weekBuckets(days)
    : days.map((d) => ({ key: d.date, from: d.date, to: d.date, visitors: d.visitors, views: d.views, leads: d.leads }))
  const n = cols.length
  const unit = weekly ? say('week', 'неделям') : say('day', 'дням')
  const [visitorsName, leadsName] = [say('Visitors', 'Посетители'), say('Requests', 'Заявки')]
  // A week: every day. Longer: five dates, the last one "сегодня" when it is,
  // so a short last column reads as a day still going rather than a drop.
  const sparse = n > 10
  const marks = sparse
    ? Array.from(new Set([0, 1, 2, 3, 4].map((k) => Math.round((k * (n - 1)) / 4))))
    : cols.map((_, i) => i)
  const mark = (c: Bucket) => (!weekly && sparse && c.to === today ? say('today', 'сегодня') : day(c.from, c.from))
  const name = (c: Bucket) => (weekly
    ? range(c.from, c.to, today)
    : `${day(c.from, today)}, ${weekday(c.from)}`)
  const going = (c: Bucket) => (c.to !== today ? '' : weekly
    ? say(' · the week is not over', ' · неделя ещё идёт')
    : say(' · today, the day is not over', ' · сегодня, день не закончился'))

  return (
    <section className={`${card} adm-glow`}>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={cardTitle}>{say(`Visitors by ${unit}`, `Посетители по ${unit}`)}</h2>
        <Legend items={[{ name: visitorsName, color: PEOPLE.color }, { name: leadsName, color: LEADS.color }]} />
      </div>
      <ColumnChart
        lines
        height={220}
        label={say(
          `Visitors and requests by ${unit}. The left and right arrows move from ${unit} to ${unit}.`,
          `Посетители и заявки по ${unit}. Стрелки влево и вправо переходят по ${unit}.`,
        )}
        columns={cols.map((c) => ({ key: c.key, values: [c.visitors, c.leads] }))}
        series={[{ name: visitorsName, ...PEOPLE }, { name: leadsName, ...LEADS }]}
        xLabels={marks.map((i) => ({ index: i, text: mark(cols[i]) }))}
        tip={(i) => {
          const c = cols[i]
          return (
            <>
              <p className="mb-1 text-[12px] text-adm-dim">{name(c)}{going(c)}</p>
              <TipRow color={PEOPLE.color} value={people(c.visitors)} name={visitorsName.toLowerCase()} />
              <TipRow color={LEADS.color} value={fmt(c.leads)} name={leadsWord(c.leads)} />
              <TipRow value={fmt(c.views)} name={viewsWord(c.views)} />
            </>
          )
        }}
        describe={(i) => {
          const c = cols[i]
          return `${name(c)}: ${people(c.visitors)}, ${leads(c.leads)}, ${views(c.views)}`
        }}
      />
      {note && <p className="mt-3 text-[12px] text-adm-dim">{note}</p>}
      <TableView
        head={[weekly ? say('Week', 'Неделя') : say('Day', 'День'), visitorsName, say('Views', 'Просмотры'), leadsName]}
        rows={[...cols].reverse().map((c) => [
          weekly ? range(c.from, c.to, today) : `${day(c.from, today)}, ${weekdayShort(c.from)}`,
          c.visitors, c.views, c.leads,
        ])}
      />
    </section>
  )
}

const upTo = (hours: number[], hour: number) => hours.slice(0, hour).reduce((s, v) => s + v, 0)

/**
 * Views by hour of the day, on Tashkent time. For a period of several days,
 * their hours added up: when during the day people come. For one day, that
 * day's hours, with the day before marked on each column; and for today,
 * the one fair comparison a day half gone allows: both days up to the last
 * full hour.
 */
export function HoursChart({ hours, day, note }: {
  hours: number[]
  day?: { date: string; today: string; nowHour: number; before?: { date: string; hours: number[] } }
  note?: string
}) {
  const words = useWords()
  const { say, fmt, views, viewsWord } = words
  const peak = peakHour(hours)
  const before = day?.before
  const isToday = !!day && day.date === day.today
  // A day by the word for it when there is one: сегодня, вчера, else its date.
  const name = (date: string) => {
    if (!day) return date
    return date === day.today ? say('today', 'сегодня') : date === shiftDay(day.today, -1) ? say('yesterday', 'вчера') : words.day(date, day.today)
  }

  // Today against the day before, both up to the last full hour: the hour
  // now running is left out of both, or today would always be behind.
  const soFar = day && before && isToday && day.nowHour > 0
    ? { now: upTo(hours, day.nowHour), was: upTo(before.hours, day.nowHour), than: say(`${name(before.date)} by this hour`, `${name(before.date)} к этому часу`) }
    : null
  const moved = soFar ? countChange(words, soFar.now, soFar.was, soFar.than, views(soFar.was)) : undefined

  const viewsOf = (date: string) => `${say('Views', 'Просмотры')}, ${name(date)}`

  return (
    <section className={card}>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 className={cardTitle}>{say('Hours of visits · Tashkent time', 'Часы посещений · по Ташкенту')}</h2>
        {day && before
          ? <Legend items={[{ name: viewsOf(day.date), color: PEOPLE.color }, { name: name(before.date), color: REFERENCE, kind: 'tick' }]} />
          : <p className="text-[12px] text-adm-dim">{peak ? <>{say('Peak:', 'Пик —')} <span className="font-medium text-adm-ink">{hh(peak.hour)}</span>, {views(peak.views)}</> : say('No data yet', 'Пока нет данных')}</p>}
      </div>
      <ColumnChart
        height={day ? 180 : 128}
        label={say('Views by hour of the day. The left and right arrows move from hour to hour.', 'Просмотры по часам дня. Стрелки влево и вправо переходят по часам.')}
        columns={hours.map((v, h) => ({ key: String(h), values: [v] }))}
        series={[{ name: say('Views', 'Просмотры'), ...PEOPLE }]}
        marks={before?.hours}
        xLabels={[0, 6, 12, 18, 23].map((h) => ({ index: h, text: String(h).padStart(2, '0') }))}
        tip={(h) => (
          <>
            <p className="mb-1 text-[12px] text-adm-dim">{hh(h)}–{String(h).padStart(2, '0')}:59{isToday && h === day?.nowHour ? say(' · the hour is not over', ' · час ещё идёт') : ''}</p>
            <TipRow color={PEOPLE.color} value={fmt(hours[h])} name={before && day ? `${viewsWord(hours[h])}, ${name(day.date)}` : viewsWord(hours[h])} />
            {before && <TipRow color={REFERENCE} value={fmt(before.hours[h] ?? 0)} name={name(before.date)} />}
          </>
        )}
        describe={(h) => `${hh(h)}: ${views(hours[h])}${before ? `; ${name(before.date)} — ${fmt(before.hours[h] ?? 0)}` : ''}`}
      />
      {day && before && (soFar || peak) && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px] text-adm-dim">
          {soFar && (
            <>
              <span>
                <span className="font-medium text-adm-ink">{say(`By ${hh(day.nowHour)}: ${views(soFar.now)}`, `К ${hh(day.nowHour)} — ${views(soFar.now)}`)}</span>
                , {say(`${soFar.than} it was ${fmt(soFar.was)}`, `${soFar.than} было ${fmt(soFar.was)}`)}
              </span>
              {moved && <ChangeChip change={moved} />}
            </>
          )}
          {soFar && peak && <span aria-hidden>·</span>}
          {peak && <span>{say('Peak:', 'Пик —')} {hh(peak.hour)}, {views(peak.views)}</span>}
        </p>
      )}
      {note && <p className="mt-3 text-[12px] text-adm-dim">{note}</p>}
      <TableView
        head={before && day ? [say('Hour', 'Час'), viewsOf(day.date), name(before.date)] : [say('Hour', 'Час'), say('Views', 'Просмотры')]}
        rows={hours.map((v, h) => (before ? [hh(h), v, before.hours[h] ?? 0] : [hh(h), v]))}
      />
    </section>
  )
}
