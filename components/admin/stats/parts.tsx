'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { topList } from '@/lib/stats/model'
import { changePercent } from '@/lib/stats/periods'
import { tone } from '@/lib/admin/theme'
import { FillRow, Icon, TILE, Triangle, button, cx } from '../ui'
import { GOOD, PEOPLE, card, cardTitle, share, useWords, type Words } from './format'

/** A figure against the period before: which way it went, by how much, and the same in words. */
export interface Change {
  tone: 'up' | 'down' | 'flat'
  /** What the chip says: «12%», «0,3 п.п.», «было 0». */
  text: string
  /** The whole sentence, for a screen reader and the hover hint. */
  label: string
}

/**
 * How a count moved against an earlier one; nothing when both were nothing.
 * `than` is what it is held against, as it reads after «чем» and "than": «в
 * предыдущем периоде», "yesterday by this hour"; `was` is the earlier figure in words.
 */
export function countChange({ say, fmt }: Words, now: number, before: number, than: string, was: string): Change | undefined {
  const pct = changePercent(now, before)
  if (pct === null) {
    const Than = `${than.charAt(0).toUpperCase()}${than.slice(1)}`
    return now > 0 ? { tone: 'flat', text: say('was 0', 'было 0'), label: say(`${Than} it was 0`, `${Than} было 0`) } : undefined
  }
  if (pct === 0) {
    return {
      tone: 'flat',
      text: '0%',
      label: now === before
        ? say(`The same as ${than}: ${was}`, `Столько же, сколько ${than}: ${was}`)
        : say(`Almost the same as ${than}: it was ${was}`, `Почти столько же, сколько ${than}: было ${was}`),
    }
  }
  const by = `${fmt(Math.abs(pct))}%`
  return {
    tone: pct > 0 ? 'up' : 'down',
    text: by,
    label: say(`${by} ${pct > 0 ? 'more' : 'less'} than ${than}: it was ${was}`, `На ${by} ${pct > 0 ? 'больше' : 'меньше'}, чем ${than}: было ${was}`),
  }
}

/** How a percentage moved, in percentage points: a percent of a percent would mislead. */
export function pointsChange({ say, decimal }: Words, now: number, before: number, than: string): Change {
  const diff = Math.round((now - before) * 10) / 10
  const was = `${decimal(before)}%`
  const points = say('pp', 'п.п.')
  if (diff === 0) return { tone: 'flat', text: `0 ${points}`, label: say(`The same as ${than}: ${was}`, `Как ${than}: ${was}`) }
  const by = `${decimal(Math.abs(diff))} ${points}`
  return {
    tone: diff > 0 ? 'up' : 'down',
    text: by,
    label: say(`${by} ${diff > 0 ? 'higher' : 'lower'} than ${than}: it was ${was}`, `На ${by} ${diff > 0 ? 'выше' : 'ниже'}, чем ${than}: было ${was}`),
  }
}

/** The change beside a figure: an arrow, the amount, and the whole sentence for a screen reader and the hover hint. */
export function ChangeChip({ change }: { change: Change }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] tabular-nums text-adm-soft"
      title={change.label}
    >
      {change.tone !== 'flat' && <Triangle up={change.tone === 'up'} />}
      <span aria-hidden>{change.text}</span>
      <span className="sr-only">{change.label}</span>
    </span>
  )
}

/** One headline figure: what it is, the number, how it moved, and a line of context. */
export function Stat({ label, value, hint, hintTitle, swatch, good, change }: {
  label: string
  value: string
  hint?: string
  hintTitle?: string
  swatch?: string
  /** The figure itself is good news (a conversion of one percent or more). */
  good?: boolean
  change?: Change
}) {
  return (
    <div className={cx(TILE, 'flex min-h-[132px] flex-col p-4', good && 'adm-glow-green')}>
      <p className="flex items-center gap-2 text-[13px] text-adm-soft">
        {swatch && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: swatch }} />}
        {label}
      </p>
      <p className="mt-auto flex flex-wrap items-baseline gap-x-2.5 pt-3 text-adm-ink">
        <span className="text-[clamp(32px,10vw,46px)] font-extralight leading-none tracking-[-0.045em]">{value}</span>
        {change && <ChangeChip change={change} />}
      </p>
      {hint && <p className="mt-2 text-[12px] leading-snug text-adm-dim" title={hintTitle}>{hint}</p>}
    </div>
  )
}

/**
 * One breakdown: name, count, share of all views, and a bar against the
 * largest row. The first `limit` rows; the rest on request.
 */
export function Breakdown({ title, counts, total, limit, label, empty }: {
  title: string
  counts: Record<string, number>
  total: number
  limit: number
  label?: (key: string) => ReactNode
  empty?: string
}) {
  const { say, fmt } = useWords()
  const [open, setOpen] = useState(false)
  const all = useMemo(() => topList(counts, Infinity), [counts])
  const rows = open ? all : all.slice(0, limit)
  const max = all[0]?.count || 1
  const named = label ?? ((key: string) => key)
  return (
    <section className="min-w-0 rounded-adm-lg bg-adm-panel p-1">
      <h2 className={`${cardTitle} px-3 pb-4 pt-3 sm:px-4 sm:pt-4`}>{title}</h2>
      {all.length === 0 ? (
        <p className="px-3 pb-4 text-[13px] text-adm-dim sm:px-4">{empty ?? say('No data yet', 'Пока нет данных')}</p>
      ) : (
        <ul className="space-y-[3px]">
          {rows.map((r) => (
            <li key={r.key}>
              <FillRow
                part={r.count / max}
                color={PEOPLE.color}
                value={fmt(r.count)}
                count={<span className="inline-block w-8 text-right">{share(r.count, total)}</span>}
                className="!min-h-[44px] !py-2"
              >
                <span className="block truncate" title={typeof named(r.key) === 'string' ? String(named(r.key)) : r.key}>{named(r.key)}</span>
              </FillRow>
            </li>
          ))}
        </ul>
      )}
      {all.length > limit && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={button('quiet', 'mt-1 w-full text-[13px]')}>
          {open ? say('Show less', 'Свернуть') : `${say('Show all', 'Показать все')} · ${fmt(all.length)}`}
          <Icon name={open ? 'caret-up' : 'caret-down'} size={12} />
        </button>
      )}
    </section>
  )
}

/**
 * A page of the site as a row's name: the section's or the project's name
 * with its address beside it, opening the page itself in a new tab.
 */
export function PageName({ path, titles }: { path: string; titles: Record<string, string> }) {
  const name = useWords().page(path) ?? titles[path]
  return (
    <a
      href={path}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded outline-none transition-colors duration-150 hover:text-adm-ink hover:underline focus-visible:ring-1 focus-visible:ring-adm-ink/40"
    >
      {name
        ? <>{name} <span className="font-mono text-[12px] text-adm-dim">{path}</span></>
        : <span className="font-mono text-[12px]">{path}</span>}
    </a>
  )
}

/** People on the site in the last five minutes; the dot pulses while there are any. */
export function OnlineNow({ count }: { count: number | null }) {
  const { say, fmt } = useWords()
  const live = (count ?? 0) > 0
  return (
    <p className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] text-adm-soft">
      <span aria-hidden className="relative flex h-2 w-2">
        {live && <span className="absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping motion-safe:[animation-duration:2s]" style={{ background: GOOD }} />}
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: live ? GOOD : tone('step2') }} />
      </span>
      {say('On the site now:', 'Сейчас на сайте:')} <b className="font-medium text-adm-ink">{count === null ? '—' : fmt(count)}</b>
    </p>
  )
}

/**
 * The page's shape while the first numbers load, so that they arrive into
 * their places rather than push the page around.
 */
export function Skeleton() {
  const { say } = useWords()
  const bar = 'rounded bg-adm-ink/[0.06] motion-safe:animate-pulse'
  return (
    <div className="space-y-2">
      <p role="status" className="sr-only">{say('Loading the statistics…', 'Загружаем статистику…')}</p>
      <div aria-hidden className="grid grid-cols-2 gap-[3px] rounded-adm-lg bg-adm-panel p-1 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cx(TILE, 'min-h-[132px] p-4')}>
            <div className={`${bar} my-[3px] h-3 w-20`} />
            <div className={`${bar} mt-2 h-7 w-24`} />
            <div className={`${bar} mt-2.5 h-2.5 w-28`} />
          </div>
        ))}
      </div>
      <div aria-hidden className={card}>
        <div className={`${bar} h-3.5 w-44`} />
        <div className={`${bar} mt-6 h-[188px] w-full`} />
      </div>
      <div aria-hidden className="grid gap-2 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className={card}>
            <div className={`${bar} h-3.5 w-28`} />
            {[0, 1, 2, 3, 4].map((r) => <div key={r} className={`${bar} mt-4 h-3 w-full`} />)}
          </div>
        ))}
      </div>
    </div>
  )
}
