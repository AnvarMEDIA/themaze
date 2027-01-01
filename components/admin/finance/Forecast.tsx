'use client'

import { useEffect, useState } from 'react'
import { formatMoney } from '@/lib/finance/money'
import { tone } from '@/lib/admin/theme'
import { LineChart, LineLegend } from '../charts'
import { Blank, Empty, Figure, Panel, PanelHead, TABLE, TILE, TILES, segment } from '../ui'
import type { Forecast as ForecastData } from '@/lib/finance/forecast'
import { useFinanceLang } from './lang'
import { useLoad } from './useLoad'
import { LoadError } from './LoadError'

const SPANS = [3, 6, 12] as const
const SPAN_KEY: Record<number, string> = { 3: 'fc.months3', 6: 'fc.months6', 12: 'fc.months12' }
const STORAGE_KEY = 'maze_finance_forecast_months'

/**
 * What is expected to move over the coming months.
 *
 * Every column is labelled by where it came from, and the running total is
 * called "running", never "balance": the module has no idea what is in the
 * bank, and a forecast that reads as fact is worse than no forecast.
 */
export function Forecast() {
  const { t, locale, month: monthName } = useFinanceLang()
  const [months, setMonths] = useState<number>(6)
  const [data, setData] = useState<ForecastData | null>(null)
  const [ready, setReady] = useState(false)
  const [picked, setPicked] = useState(0)
  const [looked, setLooked] = useState<number | null>(null)

  useEffect(() => {
    try {
      const raw = Number(window.localStorage.getItem(STORAGE_KEY))
      if (SPANS.includes(raw as typeof SPANS[number])) setMonths(raw)
    } catch { /* ignore */ }
    setReady(true)
  }, [])

  const { state, load } = useLoad<[ForecastData]>(
    ready ? [`/api/finance/forecast?months=${months}`] : null, setData,
  )

  const changeSpan = (n: number) => {
    setMonths(n)
    try { window.localStorage.setItem(STORAGE_KEY, String(n)) } catch { /* ignore */ }
  }

  if (state === 'failed') return <LoadError onRetry={load} />
  if (state === 'loading' || !data) {
    return <Blank className="h-72" />
  }

  const cur = data.baseCurrency
  const money = (v: number) => formatMoney(v, cur, { locale })
  const compact = (v: number) => formatMoney(v, cur, { compact: true, locale })
  const label = (m: string) => `${monthName(Number(m.slice(5, 7)) - 1)} ${m.slice(2, 4)}`

  const short = (v: number) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(v)
  const at = Math.min(looked ?? picked, data.months.length - 1)
  const lines = [
    { name: t('fc.expectedIn'), color: 'green' as const, sign: () => '+', values: data.months.map((m) => m.receivables + m.overdue + m.scheduledIn) },
    { name: t('fc.expectedOut'), color: 'red' as const, sign: () => '−', values: data.months.map((m) => m.scheduledOut + m.estimatedOut) },
    { name: t('fc.cumulative'), color: 'blue' as const, sign: (v: number) => (v < 0 ? '= −' : '= '), values: data.months.map((m) => m.cumulative) },
  ]

  const hasAnything =
    data.totals.expectedIn !== 0 || data.totals.expectedOut !== 0 || data.unscheduled !== 0

  return (
    <Panel glow>
      <PanelHead
        className="mb-5"
        title={t('fc.title')}
        hint={t('fc.subtitle', { n: data.months.length, currency: cur })}
        action={
          <div className="flex flex-wrap gap-1">
            {SPANS.map((n) => (
              <button key={n} type="button" onClick={() => changeSpan(n)} aria-pressed={months === n} className={segment(months === n, 'px-3.5')}>
                {t(SPAN_KEY[n])}
              </button>
            ))}
          </div>
        }
      />

      {!hasAnything ? (
        <Empty title={t('fc.empty')} hint={t('fc.emptyHint')} />
      ) : (
        <>
          <div className={`${TILES} mb-6 sm:grid-cols-3`}>
            <Summary label={t('fc.expectedIn')} value={compact(data.totals.expectedIn)} tone={tone('green-ink')} />
            <Summary label={t('fc.expectedOut')} value={compact(data.totals.expectedOut)} tone={tone('red-ink')} />
            <Summary
              label={t('fc.expectedNet')} value={compact(data.totals.net)}
              tone={tone(data.totals.net >= 0 ? 'ink' : 'red-ink')}
            />
          </div>

          <div className="mb-6">
            <div className="mb-5 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap sm:items-baseline">
              <p className="text-[13px] font-medium text-adm-ink">{label(data.months[at].month)}</p>
              <LineLegend items={lines.map((l) => ({ name: l.name, color: l.color, value: money(l.values[at]) }))} />
            </div>
            <LineChart
              labels={data.months.map((m) => monthName(Number(m.month.slice(5, 7)) - 1))}
              series={lines}
              last={data.months.length - 1}
              expected
              picked={Math.min(picked, data.months.length - 1)}
              shown={at}
              onPick={setPicked}
              onLook={setLooked}
              nameOf={(i) => `${label(data.months[i].month)}. ${lines.map((l) => `${l.name}: ${money(l.values[i])}`).join(', ')}`}
              axis={short}
            />
          </div>

          <div className={`overflow-x-auto transition-opacity ${data.months.length === months ? '' : 'opacity-50'}`}>
            <table className={`${TABLE} sm:min-w-[720px]`}>
              <thead>
                <tr>
                  <th className="pr-3">{t('fc.month')}</th>
                  <th className="px-3 text-right">{t('fc.receivables')}</th>
                  <th className="px-3 text-right">{t('fc.overdue')}</th>
                  <th className="px-3 text-right">{t('fc.scheduledIn')}</th>
                  <th className="px-3 text-right">{t('fc.scheduledOut')}</th>
                  <th className="px-3 text-right">{t('fc.estimatedOut')}</th>
                  <th className="px-3 text-right">{t('fc.net')}</th>
                  <th className="pl-3 text-right">{t('fc.cumulative')}</th>
                </tr>
              </thead>
              <tbody>
                {data.months.map((m) => (
                  <tr key={m.month}>
                    <td className="py-3 pr-3 text-adm-ink tabular-nums whitespace-nowrap">{label(m.month)}</td>
                    <Cell value={m.receivables} money={money} tone={tone('green-ink')} />
                    <Cell value={m.overdue} money={money} tone={tone('yellow-ink')} />
                    <Cell value={m.scheduledIn} money={money} tone={tone('green-ink')} />
                    <Cell value={m.scheduledOut} money={money} tone={tone('red-ink')} />
                    <Cell value={m.estimatedOut} money={money} tone={tone('soft')} />
                    <td className={`px-3 py-3 text-right tabular-nums ${m.net >= 0 ? 'text-adm-ink' : 'text-adm-red-ink'}`}>
                      {money(m.net)}
                    </td>
                    <td className={`pl-3 py-3 text-right tabular-nums ${m.cumulative >= 0 ? 'text-adm-soft' : 'text-adm-red-ink'}`}>
                      {money(m.cumulative)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Where the numbers come from. An estimate presented without its
              basis is indistinguishable from a measurement. */}
          <div className="mt-4 pt-4 border-t border-adm-line space-y-1.5">
            <p className="text-[12px] text-adm-dim leading-relaxed">{t('fc.notBalance')}</p>
            <p className="text-[12px] text-adm-dim leading-relaxed">
              {data.runRate.hasHistory
                ? t('fc.runRate', { v: money(data.runRate.monthlyAverage), n: data.runRate.months })
                : t('fc.noHistory')}
            </p>
            {data.unscheduled > 0 && (
              <p className="text-[12px] text-adm-yellow-ink leading-relaxed">
                {t('fc.unscheduled', { v: money(data.unscheduled) })}
              </p>
            )}
          </div>
        </>
      )}
    </Panel>
  )
}

function Summary({ label, value, tone: colour }: { label: string; value: string; tone: string }) {
  return (
    // A line on a phone, where three columns are narrower than the amounts.
    <div className={`${TILE} flex items-baseline justify-between gap-3 px-4 py-3.5 sm:block`}>
      <p className="text-[13px] text-adm-soft sm:mb-2.5">{label}</p>
      <p className="leading-none" style={{ color: colour }}><Figure text={value} className="text-[24px] !tracking-[-0.03em]" unit="text-[13px]" /></p>
    </div>
  )
}

/** A zero reads as a dash: an empty month should look empty, not like a total. */
function Cell({ value, money, tone: colour }: { value: number; money: (v: number) => string; tone: string }) {
  return (
    <td className="px-3 py-3 text-right tabular-nums" style={{ color: value > 0 ? colour : tone('dim') }}>
      {value > 0 ? money(value) : '—'}
    </td>
  )
}
