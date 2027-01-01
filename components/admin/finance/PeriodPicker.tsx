'use client'

import { useEffect, useRef, useState } from 'react'
import { asOf, booksOf, type Books } from '@/lib/finance/books'
import { PERIOD_PRESETS, resolvePeriod, type PeriodPreset } from '@/lib/finance/period'
import { useFinanceLang } from './lang'

export interface PeriodValue {
  preset: PeriodPreset
  from: string
  to: string
}

export const PERIOD_LABEL: Record<PeriodPreset, string> = {
  month: 'dash.periodMonth',
  lastMonth: 'dash.periodLastMonth',
  quarter: 'dash.periodQuarter',
  year: 'dash.periodYear',
  last12: 'dash.period12',
  all: 'dash.periodAll',
  custom: 'dash.periodCustom',
}

/** Turn a period into the query string the finance APIs expect. */
export function periodQuery(p: PeriodValue): string {
  if (p.preset === 'custom') {
    const q = new URLSearchParams()
    if (p.from) q.set('from', p.from)
    if (p.to) q.set('to', p.to)
    return q.toString()
  }
  return `preset=${p.preset}`
}

const PRESETS: PeriodValue[] = PERIOD_PRESETS.filter((p) => p !== 'custom').map((preset) => ({ preset, from: '', to: '' }))

/**
 * The periods that say something about these books. An archived year is over,
 * so it has quarters instead of "this month"; books just opened have no last
 * month yet.
 */
function offered(books?: Books): PeriodValue[] {
  if (!books) return PRESETS
  const { year, from } = books
  if (year === null) return PRESETS.filter((p) => p.preset === 'all' || resolvePeriod(p.preset, asOf(books)).from >= from)
  const quarter = (first: string, last: string): PeriodValue => ({ preset: 'custom', from: `${year}-${first}`, to: `${year}-${last}` })
  return [
    { preset: 'year', from: '', to: '' },
    quarter('01-01', '03-31'), quarter('04-01', '06-30'), quarter('07-01', '09-30'), quarter('10-01', '12-31'),
    { preset: 'all', from: '', to: '' },
  ]
}

const same = (a: PeriodValue, b: PeriodValue) => a.preset === b.preset && a.from === b.from && a.to === b.to

/** Whether a remembered period still has anything to show in these books. */
export const isOffered = (p: PeriodValue, books: Books) =>
  (p.preset === 'custom'
    ? [p.from, p.to].some((day) => !day || booksOf(day).year === books.year)
    : offered(books).some((o) => o.preset === p.preset))

/**
 * Reporting-period selector. Presets cover the everyday cases; a custom range
 * is there for the ones they don't (a client's financial year, a single
 * campaign). The choice is remembered so the dashboard opens where the studio
 * left it.
 */
export function PeriodPicker({
  value, onChange, books,
}: {
  value: PeriodValue
  onChange: (v: PeriodValue) => void
  /** The company's books on the screen. MFC has none: it goes on from year to year. */
  books?: Books
}) {
  const { t } = useFinanceLang()
  const choices = offered(books)
  const custom = value.preset === 'custom' && !choices.some((c) => same(c, value))
  const [openCustom, setOpenCustom] = useState(custom)
  const firstRender = useRef(true)

  const label = ({ preset, from }: PeriodValue) => {
    if (preset === 'custom') return t('books.quarter', { n: (Number(from.slice(5, 7)) + 2) / 3 })
    return preset === 'year' && books?.year ? t('books.wholeYear', { year: books.year }) : t(PERIOD_LABEL[preset])
  }

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    if (!custom) setOpenCustom(false)
  }, [custom, value.preset, value.from, value.to])

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {/* Wraps rather than scrolls: on a phone the last presets ("All time",
          "Custom") fall off the end of a scroll container with nothing to
          hint they are there. On desktop all six still fit on one line. */}
      <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[#232323] bg-[#0D0D0D] p-0.5">
        {choices.map((p) => (
          <button
            key={p.preset + p.from}
            type="button"
            onClick={() => onChange(p)}
            aria-pressed={same(p, value)}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium whitespace-nowrap transition-colors ${
              same(p, value)
                ? 'bg-[#C8FF47]/12 text-[#C8FF47]'
                : 'text-[#888] hover:text-white'
            }`}
          >
            {label(p)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOpenCustom((v) => !v)}
          aria-pressed={custom}
          className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium whitespace-nowrap transition-colors ${
            custom
              ? 'bg-[#C8FF47]/12 text-[#C8FF47]'
              : 'text-[#888] hover:text-white'
          }`}
        >
          {t('dash.periodCustom')}
        </button>
      </div>

      {openCustom && (
        <div className="flex items-center gap-1.5 fin-fade">
          <input
            type="date"
            value={value.from}
            min={books?.from || undefined}
            max={value.to || books?.to || undefined}
            onChange={(e) => onChange({ preset: 'custom', from: e.target.value, to: value.to })}
            aria-label={t('dash.periodFrom')}
            className="bg-[#111] border border-[#252525] rounded-lg px-2.5 py-1.5 text-[12px] text-[#EDEBE3] focus:outline-none focus:border-[#C8FF47] transition-colors"
          />
          <span className="text-[#8A8A8A] text-xs">–</span>
          <input
            type="date"
            value={value.to}
            min={value.from || books?.from || undefined}
            max={books?.to || undefined}
            onChange={(e) => onChange({ preset: 'custom', from: value.from, to: e.target.value })}
            aria-label={t('dash.periodTo')}
            className="bg-[#111] border border-[#252525] rounded-lg px-2.5 py-1.5 text-[12px] text-[#EDEBE3] focus:outline-none focus:border-[#C8FF47] transition-colors"
          />
        </div>
      )}
    </div>
  )
}
