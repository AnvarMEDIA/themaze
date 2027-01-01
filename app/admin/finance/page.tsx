'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatMoney, convert } from '@/lib/finance/money'
import { CURRENCIES, type Currency, type FinanceSummary } from '@/lib/finance/types'
import { MonthlyBars, HBars } from '@/components/admin/finance/Charts'
import { FIN_COLORS } from '@/components/admin/finance/tokens'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { PeriodPicker, periodQuery } from '@/components/admin/finance/PeriodPicker'
import { Delta } from '@/components/admin/finance/Delta'
import { calendarPath, readCalMonth, writeCalMonth } from '@/components/admin/finance/calendarMonth'
import { monthAt } from '@/lib/finance/books'
import { rangeLabel } from '@/lib/finance/date'
import { Tile } from '@/components/admin/finance/Tile'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { usePeriod } from '@/components/admin/finance/usePeriod'
import { LoadError } from '@/components/admin/finance/LoadError'
import { DownloadLink } from '@/components/admin/finance/DownloadLink'

export default function FinanceDashboard() {
  const { t, locale, tStatus, tKind } = useFinanceLang()
  const books = useBooks()
  const [sum, setSum] = useState<FinanceSummary | null>(null)
  const [period, changePeriod] = usePeriod(books)
  // "Show in other currencies" — remembered like the language choice.
  const [multiCurrency, setMultiCurrency] = useState(false)
  // Which month the chart marks as current — the same one the Calendar tab
  // will open, so the two screens never disagree about where you left off.
  const [calMonth, setCalMonth] = useState('')

  useEffect(() => {
    try { setMultiCurrency(window.localStorage.getItem('maze_finance_multicurrency') === '1') } catch { /* ignore */ }
    setCalMonth(readCalMonth(books))
  }, [books])

  const { state, load } = useLoad<[FinanceSummary]>(
    period && [books.api(`/summary?${periodQuery(period)}`)], setSum,
  )

  // Picking a month on the chart shows its amounts; the Calendar tab opens on
  // the same month, from the link by the chart or on its own later.
  const pickMonth = (m: string) => {
    setCalMonth(m)
    writeCalMonth(m, books)
  }

  const toggleMultiCurrency = () => {
    setMultiCurrency((v) => {
      const next = !v
      try { window.localStorage.setItem('maze_finance_multicurrency', next ? '1' : '0') } catch { /* ignore */ }
      return next
    })
  }

  if (state === 'failed') return <LoadError page onRetry={load} />
  if (state === 'loading' || !sum || !period) {
    return (
      <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">
        <div className="h-8 w-56 bg-[#141414] rounded animate-pulse mb-8" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-xl bg-[#0D0D0D] border border-[#1A1A1A] animate-pulse" />)}
        </div>
        <div className="h-72 rounded-xl bg-[#0D0D0D] border border-[#1A1A1A] animate-pulse" />
      </div>
    )
  }

  const { kpis, baseCurrency } = sum
  const fmt = (v: number) => formatMoney(v, baseCurrency, { compact: true, locale })
  const hasData = sum.totalTransactions > 0 || sum.statusBreakdown.some((s) => s.count > 0)

  // Re-express a base-currency figure in every other currency we have a rate
  // for, using the rates the summary itself was computed with.
  const rateSettings = { baseCurrency, rates: sum.rates ?? {}, autoRates: true, updatedAt: '' }
  const otherCurrencies = CURRENCIES.filter(
    (c) => c !== baseCurrency && convert(1, baseCurrency, c, rateSettings) !== null,
  )
  const inOtherCurrencies = (value: number): string[] =>
    otherCurrencies
      .map((c) => {
        const v = convert(value, baseCurrency, c, rateSettings)
        return v === null ? null : formatMoney(v, c as Currency, { compact: true, locale })
      })
      .filter((s): s is string => s !== null)
  const showMulti = multiCurrency && otherCurrencies.length > 0

  const pct = (part: number, whole: number) =>
    whole > 0 ? Math.round((part / whole) * 100) : 0

  // Comparison against the window before this one. Absent for "all time" and
  // for an open-ended custom range, where there is nothing to compare with.
  const prev = sum.previous
  const COMPARE_LABEL: Record<string, string> = {
    month: t('dash.vsPrevMonth'),
    // Viewing July and comparing with June: "vs last month" would be ambiguous,
    // since last month relative to today is July itself.
    lastMonth: t('dash.vsMonthBefore'),
    quarter: t('dash.vsPrevQuarter'),
    year: t('dash.vsPrevYear'),
  }
  // Short label on the tile; the exact window it compares against goes in the
  // tooltip, where it informs without crowding the number.
  // A period still under way is held against the same days of the one before,
  // so the label names those days: "last month" would not be true.
  const prevLabel = !prev ? '' : prev.partial
    ? t('dash.vsRange', { range: rangeLabel(prev.from, prev.to, locale) })
    : COMPARE_LABEL[period.preset] ?? t('dash.vsPrev')
  const prevHint = prev ? `${prevLabel} · ${prev.from} – ${prev.to}` : ''

  const clientItems = (sum.clients ?? []).map((c) => ({
    label: c.name || t('dash.unassignedClient'),
    value: c.total,
  }))
  const clientTotal = clientItems.reduce((s, c) => s + c.value, 0)
  const statusItems = sum.statusBreakdown
    .filter((s) => s.count > 0)
    .map((s) => ({
      label: tStatus(s.status),
      value: s.value,
      color: FIN_COLORS.status[s.status],
      sub: `${s.count}`,
    }))
  // Prefer the structured taxonomy; fall back to the free-text mix while the
  // studio still has rows to sort, so the panel is never empty.
  const kindRows = (sum.expenseKinds ?? []).filter((k) => k.total > 0)
  const anyClassified = kindRows.some((k) => k.kind !== 'unclassified')
  const expenseItems = anyClassified
    ? kindRows.map((k) => ({
        label: k.kind === 'unclassified' ? t('exp.unclassified') : tKind(k.kind),
        value: k.total,
        color: k.kind === 'unclassified' ? '#5A5A5A' : FIN_COLORS.expense,
        sub: `${k.count}`,
      }))
    : (sum.expenseCategories ?? []).map((c) => ({
        label: c.category || t('dash.uncategorised'),
        value: c.total,
        color: FIN_COLORS.expense,
      }))

  // A remembered month may be off the chart: then the one these books stand at.
  const chartMonth = sum.monthly.some((d) => d.month === calMonth) ? calMonth : monthAt(books)

  const exportHref = books.api(`/export?${periodQuery(period)}`)

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-start sm:items-end justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{t('dash.title')}</h1>
          <p className="text-sm text-[#8A8A8A] mt-1">
            {t('dash.figuresIn')} <span className="text-[#888] font-medium">{baseCurrency}</span>
            {' · '}
            {sum.ratesSource === 'cbu' ? t('dash.convertedCbu') : t('dash.convertedManual')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {otherCurrencies.length > 0 && (
            <button
              type="button"
              onClick={toggleMultiCurrency}
              aria-pressed={showMulti}
              title={showMulti ? t('dash.hideCurrencies') : t('dash.showCurrencies')}
              className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-lg border text-sm font-semibold transition-colors active:scale-[0.97] ${
                showMulti
                  ? 'border-[#C8FF47]/40 bg-[#C8FF47]/10 text-[#C8FF47]'
                  : 'border-[#2A2A2A] bg-[#161616] text-[#bbb] hover:text-white hover:border-[#333]'
              }`}
            >
              <IconCurrency size={15} />
              <span className="hidden md:inline">
                {showMulti ? t('dash.hideCurrencies') : t('dash.showCurrencies')}
              </span>
              <span className="md:hidden tabular-nums">{otherCurrencies.join(' · ')}</span>
            </button>
          )}
          {!books.archived && (
            <Link
              href={books.href('/transactions?new=1')}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-lg bg-[#C8FF47] text-[#0A0A0A] text-sm font-bold hover:bg-[#F0EEE6] transition-colors active:scale-[0.97]"
            >
              <span className="text-base leading-none">+</span>
              <span className="hidden sm:inline">{t('dash.recordPayment')}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Reporting period */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <PeriodPicker value={period} onChange={changePeriod} books={books} />
        <DownloadLink
          href={exportHref}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#2A2A2A] bg-[#161616] text-[13px] font-medium text-[#bbb] hover:text-white hover:border-[#333] transition-colors active:scale-[0.97]"
        >
          <IconDownload size={14} />
          {t('dash.export')}
        </DownloadLink>
      </div>

      {sum.unratedCurrencies?.length > 0 && (
        <div className="mb-6 rounded-xl border border-[#FFD447]/30 bg-[#FFD447]/[0.06] px-5 py-4 flex items-start gap-3">
          <span className="text-[#FFD447] text-sm leading-5" aria-hidden="true">⚠</span>
          <p className="text-[13px] text-[#E8D9A0]">
            {t('dash.unrated', { list: sum.unratedCurrencies.join(', ') })}
          </p>
        </div>
      )}

      {/* Scheduled payments that have come due. Deliberately a prompt, not an
          action: nothing reaches the ledger until the studio confirms it. */}
      {sum.dueRecurring?.length > 0 && (
        <div className="mb-6 rounded-xl border border-[#C8FF47]/25 bg-[#C8FF47]/[0.05] px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-[200px]">
            <p className="text-[13px] font-semibold text-[#C8FF47]">
              {t('rec.dueBanner', { n: sum.dueRecurring.length })}
            </p>
            <p className="text-[12px] text-[#8a8a7a] mt-0.5">{t('rec.dueBannerHint')}</p>
          </div>
          <Link
            href="/admin/finance/recurring"
            className="px-3 py-2 rounded-lg bg-[#C8FF47] text-[#0A0A0A] text-[13px] font-bold hover:bg-[#F0EEE6] transition-colors active:scale-[0.97] whitespace-nowrap"
          >
            {t('rec.viewAll')}
          </Link>
        </div>
      )}

      {/* Until every foreign-currency row carries its own day's rate, the
          figures above can still move. Better said out loud than discovered. */}
      {(sum.unlockedFxCount ?? 0) > 0 && (
        <div className="mb-6 rounded-xl border border-[#FFD447]/30 bg-[#FFD447]/[0.06] px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-[13px] text-[#E8D9A0] min-w-0 flex-1 basis-[200px]">
            {t('dash.fxUnlocked', { n: sum.unlockedFxCount })}
          </p>
          <Link
            href="/admin/finance/settings"
            className="px-3 py-2 rounded-lg bg-[#FFD447] text-[#0A0A0A] text-[13px] font-bold hover:bg-[#F0EEE6] transition-colors active:scale-[0.97] whitespace-nowrap"
          >
            {t('fx.run')}
          </Link>
        </div>
      )}

      {!hasData && (
        <div className="mb-6 rounded-xl border border-[#1E1E1E] bg-[#0D0D0D] px-6 py-10 text-center">
          <p className="text-white font-semibold mb-1">{t(books.archived ? 'dash.emptyTitle' : 'books.emptyTitle', { year: books.from.slice(0, 4) })}</p>
          {!books.archived && <p className="text-sm text-[#8A8A8A]">{t('books.emptyBody', { year: Number(books.from.slice(0, 4)) - 1 })}</p>}
          {!books.archived && <div className="flex items-center justify-center gap-3 mt-5">
            <Link href={books.href('/clients?new=1')} className="px-4 py-2 rounded-lg bg-[#161616] border border-[#252525] text-sm text-[#ddd] hover:border-[#333] transition-colors">{t('dash.addClient')}</Link>
            <Link href={books.href('/transactions?new=1')} className="px-4 py-2 rounded-lg bg-[#C8FF47] text-[#0A0A0A] text-sm font-bold hover:bg-[#F0EEE6] transition-colors active:scale-[0.97]">{t('dash.recordAPayment')}</Link>
          </div>}
        </div>
      )}

      {/* KPI row — period figures, then receivables (point-in-time) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-3 sm:mb-4">
        <Tile
          label={t('dash.kpiRevenue')} value={fmt(kpis.revenue)} accent="#C8FF47"
          hint={prev ? prevLabel : t('dash.forPeriod')}
          alt={showMulti ? inOtherCurrencies(kpis.revenue) : undefined}
          delta={prev && <Delta current={kpis.revenue} previous={prev.revenue} label={prevHint} />}
        />
        <Tile
          label={t('dash.kpiExpenses')} value={fmt(kpis.expense)} accent={FIN_COLORS.expense}
          hint={kpis.revenue > 0 ? t('dash.ofRevenue', { p: pct(kpis.expense, kpis.revenue) }) : t('dash.forPeriod')}
          alt={showMulti ? inOtherCurrencies(kpis.expense) : undefined}
          // Spending more is not an improvement, so the arrow colours invert.
          delta={prev && <Delta current={kpis.expense} previous={prev.expense} goodWhen="down" label={prevHint} />}
        />
        <Tile
          label={t('dash.kpiProfit')} value={fmt(kpis.profit)}
          accent={kpis.profit >= 0 ? '#6FA02E' : '#D9563A'}
          hint={kpis.revenue > 0 ? t('dash.marginOf', { p: pct(kpis.profit, kpis.revenue) }) : t('dash.forPeriod')}
          alt={showMulti ? inOtherCurrencies(kpis.profit) : undefined}
          delta={prev && <Delta current={kpis.profit} previous={prev.profit} label={prevHint} />}
        />
        <Tile
          label={t('dash.kpiOutstanding')} value={fmt(kpis.outstanding)} accent="#FFD447"
          hint={kpis.overdue > 0 ? t('dash.overdueHint', { v: fmt(kpis.overdue) }) : t('dash.hintOutstanding')}
          hintAlert={kpis.overdue > 0}
          alt={showMulti ? inOtherCurrencies(kpis.outstanding) : undefined}
        />
      </div>

      {/* Secondary counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8">
        <MiniStat label={t('dash.activeProjects')} value={kpis.activeProjects} href={books.href('/projects')} />
        <MiniStat label={t('dash.clients')} value={kpis.totalClients} href={books.href('/clients')} />
        <MiniStat label={t('dash.transactions')} value={sum.totalTransactions ?? sum.recentTransactions.length} href={books.href('/transactions')} />
        <div className="rounded-xl bg-[#0D0D0D] border border-[#1A1A1A] px-4 py-3.5 flex flex-col justify-center">
          <p className="text-[11px] text-[#8A8A8A] mb-1">{t(books.archived ? 'books.revenueTo' : 'books.revenueFrom', { year: books.year ?? books.from.slice(0, 4) })}</p>
          <p className="text-[clamp(15px,4.4vw,20px)] font-bold text-white tabular-nums">{fmt(kpis.revenueAllTime)}</p>
        </div>
      </div>

      {/* Overdue receivables — only when there is something to chase */}
      {sum.overdueProjects?.length > 0 && (
        <div className="rounded-xl bg-[#0D0D0D] border border-[#D9563A]/30 mb-6">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E1E1E]">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D9563A]" />
              {t('dash.overdueTitle')}
            </h2>
            <span className="text-sm font-bold text-[#E27A5C] tabular-nums">{fmt(kpis.overdue)}</span>
          </div>
          <div>
            {sum.overdueProjects.map((p) => (
              <div key={p.id} className="flex items-center gap-4 px-6 py-3 border-b border-[#161616] last:border-b-0">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{p.title}</p>
                  <p className="text-[11px] text-[#8A8A8A] truncate">
                    {p.client || t('dash.unassignedClient')} · {t('dash.due', { d: p.dueDate })}
                  </p>
                </div>
                <span className="text-[11px] text-[#E27A5C] whitespace-nowrap">{t('dash.daysLate', { n: p.daysLate })}</span>
                <span className="text-sm text-white tabular-nums whitespace-nowrap">{fmt(p.outstanding)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Income vs expense by month */}
      <div className="rounded-xl bg-[#0D0D0D] border border-[#1E1E1E] p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="text-sm font-semibold text-white">{t('dash.byMonth')}</h2>
          <Link
            href={books.href(calendarPath(chartMonth))}
            className="text-[11px] text-[#8A8A8A] hover:text-[#C8FF47] transition-colors"
          >
            {t('dash.byMonthHint')}
          </Link>
        </div>
        <MonthlyBars
          data={sum.monthly}
          currency={baseCurrency}
          selected={chartMonth}
          onSelect={pickMonth}
        />
      </div>

      {/* Three-up: clients, expenses, project statuses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="rounded-xl bg-[#0D0D0D] border border-[#1E1E1E] p-6">
          <div className="flex items-baseline justify-between gap-3 mb-5">
            <h2 className="text-sm font-semibold text-white">{t('dash.clientsInPeriod')}</h2>
            {clientItems.length > 0 && (
              <span className="text-[11px] text-[#8A8A8A] tabular-nums whitespace-nowrap">
                {t('dash.clientsCount', { n: clientItems.length })} · {fmt(clientTotal)}
              </span>
            )}
          </div>
          {/* Every client, not a top five — but scrolling inside the card, so a
              good month can't stretch the page past the panels beside it. */}
          <div className="max-h-[264px] overflow-y-auto pr-1 -mr-1">
            <HBars items={clientItems} currency={baseCurrency} emptyText={t('dash.noIncome')} />
          </div>
        </div>
        <div className="rounded-xl bg-[#0D0D0D] border border-[#1E1E1E] p-6">
          <h2 className="text-sm font-semibold text-white mb-5">{t('dash.expenseMix')}</h2>
          <HBars items={expenseItems} currency={baseCurrency} emptyText={t('dash.noExpenses')} />
        </div>
        <div className="rounded-xl bg-[#0D0D0D] border border-[#1E1E1E] p-6">
          <h2 className="text-sm font-semibold text-white mb-5">{t('dash.projByStatus')}</h2>
          <HBars items={statusItems} currency={baseCurrency} emptyText={t('dash.noProjects')} />
        </div>
      </div>

      {/* Recent transactions */}
      <div className="rounded-xl bg-[#0D0D0D] border border-[#1E1E1E]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E1E1E]">
          <h2 className="text-sm font-semibold text-white">{t('dash.recentTxns')}</h2>
          <Link href={books.href('/transactions')} className="text-xs text-[#8A8A8A] hover:text-[#C8FF47] transition-colors">{t('common.viewAll')}</Link>
        </div>
        {sum.recentTransactions.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#8A8A8A]">{t('dash.nothingRecorded')}</p>
        ) : (
          <div>
            {sum.recentTransactions.map((tx) => (
              <div key={tx.id} className="flex items-center gap-4 px-6 py-3 border-b border-[#161616] last:border-b-0">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0"
                  style={{ background: tx.type === 'income' ? '#6FA02E20' : '#D9563A20', color: tx.type === 'income' ? '#8Fc748' : '#E27A5C' }}
                  aria-hidden="true"
                >
                  {/* Up for money in, down for money out — the arrow has to
                      agree with the +/− sign and the colour beside it, or the
                      row reads as a contradiction at a glance. */}
                  {tx.type === 'income' ? '↑' : '↓'}
                </span>
                {/* On a phone the sum goes under the text, beside the date: next
                    to it, there would be room for the client and little more. */}
                <div className="flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 items-baseline">
                  <p className="text-sm text-white line-clamp-6 sm:line-clamp-3 [overflow-wrap:anywhere] col-span-2 sm:col-span-1">
                    {[tx.client, tx.project, tx.category, tx.note].map((part) => part?.trim()).filter(Boolean).join('\u00A0- ')
                      || t(tx.type === 'income' ? 'txn.payment' : 'txn.expense')}
                  </p>
                  <p className="text-[11px] text-[#8A8A8A]">{tx.date}</p>
                  <span className={`text-sm tabular-nums font-medium whitespace-nowrap sm:col-start-2 sm:row-start-1 sm:row-span-2 sm:self-center ${tx.type === 'income' ? 'text-[#8FC748]' : 'text-[#E27A5C]'}`}>
                    {tx.type === 'income' ? '+' : '−'}{formatMoney(tx.amount, tx.currency, { locale })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function MiniStat({ label, value, href }: { label: string; value: number | string; href: string }) {
  return (
    <Link href={href} className="rounded-xl bg-[#0D0D0D] border border-[#1A1A1A] px-4 py-3.5 hover:border-[#2A2A2A] transition-colors group">
      <p className="text-[11px] text-[#8A8A8A] mb-1">{label}</p>
      <p className="text-xl font-bold text-white tabular-nums group-hover:text-[#C8FF47] transition-colors">{value}</p>
    </Link>
  )
}

function IconCurrency({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="6.2" cy="6.2" r="4.4" stroke="currentColor" strokeWidth="1.4" />
      <path d="M9.4 3.1a4.4 4.4 0 11-3.1 8.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" transform="translate(2.6 1.5)" />
    </svg>
  )
}

function IconDownload({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 2v7m0 0L5.4 6.4M8 9l2.6-2.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.8 11v1.4A1.6 1.6 0 004.4 14h7.2a1.6 1.6 0 001.6-1.6V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
