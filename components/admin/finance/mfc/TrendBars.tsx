'use client'

import { useMemo, useState } from 'react'
import { formatMoney } from '@/lib/finance/money'
import { tone } from '@/lib/admin/theme'
import type { Currency } from '@/lib/finance/types'
import type { MfcBucket } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { todayIso } from './shared'
import { Card, CardHead, Figure } from './ui'

/** Up to this many columns are wide enough to have their amounts on them. */
const WIDE = 7

/**
 * Spending over the period: a step per day, or per month once a period is long
 * enough that daily ones would be a smear.
 *
 * One series, so no legend: the heading names it, and height alone says how
 * much. Empty days are drawn as empty steps, not skipped: a gap in spending is
 * information, and dropping it would silently compress the time.
 */
export function TrendBars({ buckets, granularity, currency, onSelect, className }: {
  buckets: MfcBucket[]
  granularity: 'day' | 'month'
  currency: Currency
  /** Opening one column: the bucket's key, YYYY-MM-DD or YYYY-MM. */
  onSelect?: (key: string) => void
  className?: string
}) {
  const { t, locale, month } = useFinanceLang()
  const [hover, setHover] = useState<number | null>(null)

  const max = useMemo(() => Math.max(...buckets.map((b) => b.total), 0), [buckets])
  if (buckets.length === 0) return null

  const money = (v: number) => formatMoney(v, currency, { locale })
  const today = todayIso()
  const now = granularity === 'day' ? today : today.slice(0, 7)

  /** A tick a person reads: "14" for a day, "Mar" for a month. */
  const label = (key: string) =>
    granularity === 'day' ? String(Number(key.slice(8, 10))) : month(Number(key.slice(5, 7)) - 1)

  const fullLabel = (key: string) => {
    if (granularity === 'month') return `${month(Number(key.slice(5, 7)) - 1)} ${key.slice(0, 4)}`
    const [y, m, d] = key.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  }

  // Enough columns to be worth a tick every so often, not on every one.
  const tickEvery = Math.max(1, Math.ceil(buckets.length / 10))
  // Nothing under the pointer: the highest column, named, rather than a bare number.
  const peak = buckets.findIndex((b) => b.total === max && max > 0)
  const at = hover ?? peak
  const active = buckets[at]

  return (
    <Card className={`flex flex-col ${className ?? ''}`}>
      {/* The heading IS the scale: on a long period the columns are months. */}
      <CardHead
        title={granularity === 'day' ? t('mfc.byDay') : t('mfc.byMonth')}
        action={onSelect && <span className="pt-1.5 text-[12px] text-adm-dim">{granularity === 'day' ? t('mfc.tapDay') : t('mfc.tapMonth')}</span>}
      />

      {/* The readout sits above the chart so a finger on a phone never covers
          the value it just asked for. */}
      <div className="mb-3 mt-3 flex min-h-[40px] flex-wrap items-baseline gap-x-3" aria-live="polite">
        {active && (
          <>
            <Figure text={money(active.total)} className="text-[32px] leading-none text-adm-ink" unit="text-[14px]" />
            <span className="text-[13px] text-adm-dim">
              {fullLabel(active.key)}{hover === null && ` · ${t('mfc.peak')}`}
            </span>
          </>
        )}
      </div>

      <div className="flex min-h-[160px] flex-1 items-end gap-[2px] sm:gap-[3px]" role="group"
           aria-label={`${granularity === 'day' ? t('mfc.byDay') : t('mfc.byMonth')}: ${buckets.length}`}>
        {buckets.map((b, i) => {
          const h = max > 0 ? (b.total / max) * 100 : 0
          const on = i === at
          // A column with nothing in it has nothing to open. Leaving it
          // clickable would answer a tap with an empty sheet.
          const openable = Boolean(onSelect) && b.count > 0
          return (
            <button
              key={b.key}
              type="button"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={openable ? () => onSelect!(b.key) : undefined}
              // A whole-height target, so a 3px-tall column is still tappable.
              className={`flex h-full min-w-[3px] flex-1 items-end self-stretch ${openable ? '' : '!cursor-default'}`}
              title={`${fullLabel(b.key)} · ${money(b.total)}`}
              aria-label={
                openable
                  ? `${fullLabel(b.key)}: ${money(b.total)} — ${t('mfc.times', { n: b.count })}`
                  : `${fullLabel(b.key)}: ${money(b.total)}`
              }
            >
              <span
                className="flex w-full justify-center overflow-hidden rounded-t-[5px] border-t-2 pt-2 text-[12px] tabular-nums text-adm-ink transition-colors duration-150"
                style={{
                  height: b.total > 0 ? `${Math.max(h, 3)}%` : '3px',
                  borderColor: b.total > 0 ? tone(on ? 'red' : 'step3') : tone('step1'),
                  background: b.total > 0
                    ? `linear-gradient(to bottom, ${on ? tone('red', 0.3) : tone('ink', 0.13)}, ${on ? tone('red', 0.03) : tone('ink', 0.03)})`
                    : 'none',
                  // A day that has not come yet is not a day without spending.
                  opacity: b.key > now ? 0.5 : 1,
                }}
              >
                {buckets.length <= WIDE && h > 24 && <span className="max-sm:hidden">{formatMoney(b.total, currency, { compact: true, locale })}</span>}
              </span>
            </button>
          )
        })}
      </div>

      {/* Ticks share the columns' geometry so each sits under the day it names.
          A column is a few pixels wide, so the label is allowed to overflow its
          own box and centre on the column. Its neighbours are empty, so there
          is nothing to collide with. */}
      <div className="mt-2.5 flex gap-[2px] sm:gap-[3px]" aria-hidden="true">
        {buckets.map((b, i) => (
          <span key={b.key} className="flex min-w-[3px] flex-1 justify-center">
            <span className="whitespace-nowrap text-[11px] tabular-nums text-adm-dim sm:text-[12px]">
              {i % tickEvery === 0 ? label(b.key) : ''}
            </span>
          </span>
        ))}
      </div>
    </Card>
  )
}
