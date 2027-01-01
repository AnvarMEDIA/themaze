'use client'

import { useState, type ReactNode } from 'react'
import { currentMonth } from '@/lib/finance/calendar'
import { formatMoney } from '@/lib/finance/money'
import type { Currency, MonthlyPoint } from '@/lib/finance/types'
import { LineChart, LineLegend, type Pin } from '../charts'
import { FillRow } from '../ui'
import { FIN_COLORS } from './tokens'
import { useFinanceLang } from './lang'

/* ── Income, expense and what is left, by month ───────────────────────────── */

export interface MonthPin extends Omit<Pin, 'at'> { /** YYYY-MM */ month: string }

/**
 * Three lines on one scale. Income and expense are never told apart by colour
 * alone: each has its name in the legend and its sign in the pill at the line.
 * The legend carries the exact amounts of one month: the one under the pointer
 * or in focus, otherwise the one picked by a click or a tap.
 */
export function MonthlyBars({ data, currency, selected, onSelect, pins = [], aside }: {
  data: MonthlyPoint[]
  currency: Currency
  /** "YYYY-MM" of the picked column; without it the chart remembers its own. */
  selected?: string
  onSelect?: (month: string) => void
  /** What happened or is due in a month. */
  pins?: MonthPin[]
  /** A card over the months to come, when there are enough of them. */
  aside?: ReactNode
}) {
  const { t, locale, month } = useFinanceLang()
  const [own, setOwn] = useState('')
  const [looked, setLooked] = useState<number | null>(null)
  if (data.length === 0) return null

  const label = (m: string) => month(Number(m.split('-')[1]) - 1)
  const full = (m: string) => `${label(m)} ${m.split('-')[0]}`
  const money = (v: number) => formatMoney(v, currency, { locale })
  // On the axis and in the pills the currency is said once, by the page.
  const short = (v: number) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(v)

  // Books just opened show their whole first year: the months to come are on it, but not first.
  const last = Math.max(0, data.filter((d) => d.month <= currentMonth()).length - 1)
  const found = data.findIndex((d) => d.month === (selected ?? own))
  const picked = found >= 0 ? found : last
  const shown = looked ?? picked
  const net = (d: MonthlyPoint) => d.income - d.expense
  const said = (i: number) => pins.filter((p) => p.month === data[i].month).map((p) => p.title)
  const signed = (v: number) => `${v < 0 ? '−' : ''}${money(Math.abs(v))}`

  return (
    <div>
      <div className="mb-5 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap sm:items-baseline">
        <p className="text-[13px] font-medium text-adm-ink">
          {full(data[shown].month)}
          {said(shown).length > 0 && <span className="font-normal text-adm-dim"> · {said(shown).join(' · ')}</span>}
        </p>
        <LineLegend
          items={[
            { name: t('cal.legendIn'), value: money(data[shown].income), color: 'green' },
            { name: t('cal.legendOut'), value: money(data[shown].expense), color: 'red' },
            { name: t('cal.net'), value: signed(net(data[shown])), color: 'blue' },
          ]}
        />
      </div>
      <LineChart
        labels={data.map((d) => label(d.month))}
        series={[
          { name: t('cal.legendIn'), color: 'green', values: data.map((d) => d.income), sign: () => '+' },
          { name: t('cal.legendOut'), color: 'red', values: data.map((d) => d.expense), sign: () => '−' },
          { name: t('cal.net'), color: 'blue', values: data.map(net), sign: (v) => (v < 0 ? '= −' : '= ') },
        ]}
        last={last}
        picked={picked}
        shown={shown}
        onPick={(i) => (onSelect ?? setOwn)(data[i].month)}
        onLook={setLooked}
        nameOf={(i) => [
          `${full(data[i].month)}. ${t('cal.legendIn')}: ${money(data[i].income)}, ${t('cal.legendOut')}: ${money(data[i].expense)}, ${t('cal.net')}: ${signed(net(data[i]))}`,
          ...said(i),
        ].join('. ')}
        axis={short}
        pins={pins.flatMap((p) => { const at = data.findIndex((d) => d.month === p.month); return at < 0 ? [] : [{ at, icon: p.icon, title: p.title }] })}
        aside={data.length - 1 - last >= 4 ? aside : undefined}
      />
    </div>
  )
}

/* ── A ranked list whose rows are their own bars ──────────────────────────── */

export interface HBarItem {
  label: string
  value: number
  color?: string
  sub?: string
  href?: string
}

export function HBars({ items, currency, emptyText = 'No data yet' }: {
  items: HBarItem[]
  currency: Currency
  emptyText?: string
}) {
  const { locale } = useFinanceLang()
  if (!items.length) return <p className="py-10 text-center text-[13px] text-adm-dim">{emptyText}</p>
  const max = Math.max(1, ...items.map((i) => i.value))

  return (
    <ul className="space-y-[3px]">
      {items.map((it, idx) => (
        <li key={`${it.label}-${idx}`}>
          <FillRow
            part={it.value / max}
            color={it.color ?? FIN_COLORS.income}
            count={it.sub}
            value={formatMoney(it.value, currency, { compact: true, locale })}
            href={it.href}
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{it.label}</span>
          </FillRow>
        </li>
      ))}
    </ul>
  )
}
