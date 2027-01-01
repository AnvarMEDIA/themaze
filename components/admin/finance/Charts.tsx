'use client'

import { useState } from 'react'
import { currentMonth } from '@/lib/finance/calendar'
import { formatMoney } from '@/lib/finance/money'
import type { Currency, MonthlyPoint } from '@/lib/finance/types'
import { FIN_COLORS } from './tokens'
import { useFinanceLang } from './lang'

/* ── Income vs expense, by month ──────────────────────────────────────────── */

/**
 * Two series, so the pair needs a legend — and income/expense are never told
 * apart by colour alone: income is always the left bar, expense always the
 * right. The legend carries the exact amounts of one month: the one under the
 * pointer or in focus, otherwise the one picked by a click or a tap.
 */
export function MonthlyBars({
  data, currency, selected, onSelect,
}: {
  data: MonthlyPoint[]
  currency: Currency
  /** "YYYY-MM" of the picked column; without it the chart remembers its own. */
  selected?: string
  onSelect?: (month: string) => void
}) {
  const { t, locale, month } = useFinanceLang()
  const [own, setOwn] = useState('')
  const [looked, setLooked] = useState('')
  if (data.length === 0) return null

  // One scale for both series, or the columns can't be compared to each other.
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]))
  const height = (v: number) => `${Math.max((v / max) * 100, v > 0 ? 2 : 0)}%`

  const label = (m: string) => month(Number(m.split('-')[1]) - 1)
  const full = (m: string) => `${label(m)} ${m.split('-')[0]}`
  const money = (v: number) => formatMoney(v, currency, { locale })

  const find = (m: string) => data.find((d) => d.month === m)
  // Books just opened show their whole first year: the months to come are on it, but not first.
  const begun = data.filter((d) => d.month <= currentMonth())
  const picked = find(selected ?? own) ?? begun[begun.length - 1] ?? data[data.length - 1]
  const shown = find(looked) ?? picked
  const figures = (d: MonthlyPoint) => [
    { name: t('cal.legendIn'), value: d.income, color: FIN_COLORS.income },
    { name: t('cal.legendOut'), value: d.expense, color: FIN_COLORS.expense },
    { name: t('cal.net'), value: d.income - d.expense },
  ]

  return (
    <div>
      <div className="mb-5 sm:flex items-baseline gap-x-6">
        <p className="mb-2 sm:mb-0 text-[13px] font-semibold text-white">{full(shown.month)}</p>
        <dl className="space-y-1 sm:space-y-0 sm:flex flex-wrap gap-x-6">
          {figures(shown).map((f) => (
            <div key={f.name} className="flex items-baseline justify-between gap-2">
              <dt className="inline-flex items-center gap-1.5 text-[12px] text-[#8A8A8A]">
                {f.color && <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: f.color }} />}
                {f.name}
              </dt>
              <dd className="text-[13px] text-white tabular-nums">{money(f.value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex gap-1" onMouseLeave={() => setLooked('')}>
        {data.map((d) => {
          const on = picked.month === d.month
          return (
            <button
              key={d.month}
              type="button"
              onClick={() => (onSelect ?? setOwn)(d.month)}
              onMouseEnter={() => setLooked(d.month)}
              onFocus={() => setLooked(d.month)}
              onBlur={() => setLooked('')}
              aria-pressed={on}
              aria-label={`${full(d.month)}. ${figures(d).map((f) => `${f.name}: ${money(f.value)}`).join(', ')}`}
              className="group flex-1 min-w-0"
            >
              {/* Selection is an underline, not a fill: a tinted block spanning
                  the column's full height reads as a third bar of data. */}
              <span className={`flex items-end justify-center gap-[2px] h-52 px-[10%] border-b-2 transition-colors ${
                on ? 'border-[#C8FF47]' : 'border-transparent group-hover:border-[#333]'
              }`}>
                {[d.income, d.expense].map((v, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-t-[3px] transition-[height] duration-200 ease-out"
                    style={{ height: height(v), background: i === 0 ? FIN_COLORS.income : FIN_COLORS.expense, opacity: on ? 1 : 0.8 }}
                  />
                ))}
              </span>
              <span className={`block mt-2 text-center text-[11px] tracking-tight transition-colors ${
                on ? 'text-[#C8FF47] font-semibold' : 'text-[#8A8A8A]'
              }`}>
                {label(d.month)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ── Horizontal bars (magnitude + identity) ───────────────────────────────── */

export interface HBarItem {
  label: string
  value: number
  color?: string
  sub?: string
}

export function HBars({
  items,
  currency,
  emptyText = 'No data yet',
}: {
  items: HBarItem[]
  currency: Currency
  emptyText?: string
}) {
  const { locale } = useFinanceLang()
  if (!items.length) return <p className="py-8 text-center text-sm text-[#8A8A8A]">{emptyText}</p>
  const max = Math.max(1, ...items.map((i) => i.value))

  return (
    <div className="space-y-3">
      {items.map((it, idx) => {
        const pct = (it.value / max) * 100
        return (
          <div key={`${it.label}-${idx}`} className="group">
            <div className="flex items-center justify-between mb-1.5 text-[12px]">
              <span className="flex items-center gap-2 text-[#bbb] truncate">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: it.color ?? FIN_COLORS.income }} />
                <span className="truncate">{it.label}</span>
                {it.sub && <span className="text-[#8A8A8A] text-[11px]">{it.sub}</span>}
              </span>
              <span className="text-white tabular-nums flex-shrink-0 ml-3">{formatMoney(it.value, currency, { compact: true, locale })}</span>
            </div>
            <div className="h-2 rounded-full bg-[#1A1A1A] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out group-hover:opacity-90"
                style={{ width: `${Math.max(pct, it.value > 0 ? 3 : 0)}%`, background: it.color ?? FIN_COLORS.income }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
