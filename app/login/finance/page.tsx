'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatMoney, convert } from '@/lib/finance/money'
import { CURRENCIES, type Currency, type FinanceSummary } from '@/lib/finance/types'
import { currentMonth } from '@/lib/finance/calendar'
import { Gauge } from '@/components/admin/charts'
import { Button, Figure, Icon, IconTile, Insight, Notice, Panel, PanelHead, TILE, TILES, Triangle, button } from '@/components/admin/ui'
import { MonthlyBars, HBars, type MonthPin } from '@/components/admin/finance/Charts'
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
  // The reminder over the chart, put away until the page is opened again.
  const [later, setLater] = useState(false)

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
      <div className="px-3 sm:px-4 py-5 sm:py-6 max-w-[1400px] mx-auto">
        <div className="mb-6 h-9 w-56 animate-pulse rounded-adm-sm bg-adm-ink/[0.06]" />
        <div className="grid gap-2 lg:grid-cols-12">
          <div className="h-[420px] animate-pulse rounded-adm-lg bg-adm-panel lg:col-span-5" />
          <div className="h-[420px] animate-pulse rounded-adm-lg bg-adm-panel lg:col-span-7" />
        </div>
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
      href: books.href('/projects'),
    }))
  // Prefer the structured taxonomy; fall back to the free-text mix while the
  // studio still has rows to sort, so the panel is never empty.
  const kindRows = (sum.expenseKinds ?? []).filter((k) => k.total > 0)
  const anyClassified = kindRows.some((k) => k.kind !== 'unclassified')
  const expenseItems = anyClassified
    ? kindRows.map((k) => ({
        label: k.kind === 'unclassified' ? t('exp.unclassified') : tKind(k.kind),
        value: k.total,
        color: k.kind === 'unclassified' ? FIN_COLORS.none : FIN_COLORS.expense,
        sub: `${k.count}`,
      }))
    : (sum.expenseCategories ?? []).map((c) => ({
        label: c.category || t('dash.uncategorised'),
        value: c.total,
        color: FIN_COLORS.expense,
      }))

  // A remembered month may be off the chart: then the one these books stand at.
  const chartMonth = sum.monthly.some((d) => d.month === calMonth) ? calMonth : monthAt(books)

  // The share of the revenue that is left. Without revenue there is no share.
  const margin = kpis.revenue > 0 ? kpis.profit / kpis.revenue : null

  // What the strip of months is marked with. All of it is in the summary
  // already; a month with nothing to say has no pin.
  const top = (of: 'income' | 'expense') => sum.monthly.reduce((a, b) => (b[of] > a[of] ? b : a))
  const pins: MonthPin[] = []
  if (top('income').income > 0) pins.push({ month: top('income').month, icon: 'star', title: t('dash.pinBest') })
  if (top('expense').expense > 0 && top('expense').month !== top('income').month) pins.push({ month: top('expense').month, icon: 'credit-card', title: t('dash.pinSpend') })
  const mark = (days: string[], icon: MonthPin['icon'], title: string) => {
    for (const m of new Set(days.map((d) => d.slice(0, 7)))) if (!pins.some((p) => p.month === m)) pins.push({ month: m, icon, title })
  }
  mark((sum.overdueProjects ?? []).map((p) => p.dueDate), 'warning', t('dash.pinOverdue'))
  mark((sum.dueRecurring ?? []).map((d) => d.date), 'bell', t('dash.pinDue'))

  const due = sum.dueRecurring?.length ?? 0
  // Where the chart has months to come, the reminder stands over them.
  const onChart = sum.monthly.filter((d) => d.month > currentMonth()).length >= 4

  const exportHref = books.api(`/export?${periodQuery(period)}`)

  return (
    <div className="px-3 sm:px-4 py-5 sm:py-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-4 sm:items-end">
        <div className="min-w-0">
          <h1 className="text-[26px] sm:text-[30px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{t('dash.title')}</h1>
          <p className="mt-1 text-[13px] leading-snug text-adm-dim">
            {t('dash.figuresIn')} {baseCurrency}
            {' · '}
            {sum.ratesSource === 'cbu' ? t('dash.convertedCbu') : t('dash.convertedManual')}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-1.5">
          {otherCurrencies.length > 0 && (
            <button
              type="button"
              onClick={toggleMultiCurrency}
              aria-pressed={showMulti}
              title={showMulti ? t('dash.hideCurrencies') : t('dash.showCurrencies')}
              className={button('pill', showMulti ? '!bg-adm-ink !text-adm-page' : '')}
            >
              <Icon name="currency-circle-dollar" size={17} />
              <span className="hidden md:inline">{showMulti ? t('dash.hideCurrencies') : t('dash.showCurrencies')}</span>
              <span className="tabular-nums max-[399px]:hidden md:hidden">{otherCurrencies.join(' · ')}</span>
            </button>
          )}
          {!books.archived && (
            <Link href={books.href('/transactions?new=1')} className={button('main', 'max-sm:w-11 max-sm:px-0')} aria-label={t('dash.recordPayment')}>
              <Icon name="plus" size={15} />
              <span className="hidden sm:inline">{t('dash.recordPayment')}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Reporting period */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <PeriodPicker value={period} onChange={changePeriod} books={books} />
        <DownloadLink href={exportHref} className={button('pill')}>
          <Icon name="download-simple" size={15} />
          {t('dash.export')}
        </DownloadLink>
      </div>

      {sum.unratedCurrencies?.length > 0 && <Notice>{t('dash.unrated', { list: sum.unratedCurrencies.join(', ') })}</Notice>}

      {/* Scheduled payments that have come due. Deliberately a prompt, not an
          action: nothing reaches the ledger until the studio confirms it. */}
      {due > 0 && !later && (
        <Notice
          icon="bell"
          className={onChart ? 'lg:hidden' : ''}
          action={<Link href="/login/finance/recurring" className={button('main')}>{t('rec.viewAll')}</Link>}
        >
          {t('rec.dueBanner', { n: due })}
          <span className="mt-0.5 block text-[12px] text-adm-dim">{t('rec.dueBannerHint')}</span>
        </Notice>
      )}

      {/* Until every foreign-currency row carries its own day's rate, the
          figures above can still move. Better said out loud than discovered. */}
      {(sum.unlockedFxCount ?? 0) > 0 && (
        <Notice action={<Link href="/login/finance/settings" className={button('calm')}>{t('fx.run')}</Link>}>
          {t('dash.fxUnlocked', { n: sum.unlockedFxCount })}
        </Notice>
      )}

      {!hasData && (
        <Panel glow className="mb-2 !py-10 text-center">
          <p className="text-[20px] font-light text-adm-ink">{t(books.archived ? 'dash.emptyTitle' : 'books.emptyTitle', { year: books.from.slice(0, 4) })}</p>
          {!books.archived && <p className="mx-auto mt-1.5 max-w-[60ch] text-[13px] leading-relaxed text-adm-dim">{t('books.emptyBody', { year: Number(books.from.slice(0, 4)) - 1 })}</p>}
          {!books.archived && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
              <Link href={books.href('/clients?new=1')} className={button('calm')}>{t('dash.addClient')}</Link>
              <Link href={books.href('/transactions?new=1')} className={button('main')}>{t('dash.recordAPayment')}</Link>
            </div>
          )}
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
        {/* What is left, as a share of what came in, and the three it is made of. */}
        <Panel flush className="adm-glow-arc flex flex-col p-1 lg:col-span-5">
          <PanelHead
            className="px-3 pt-3 sm:px-4 sm:pt-4"
            title={t('dash.kpiProfit')}
            hint={prev ? prevLabel : t('dash.forPeriod')}
            action={<Link href={books.href('/reports')} className={button('pill', 'text-[13px]')}>{t('nav.reports')}</Link>}
          />
          <div className="flex flex-1 flex-col justify-center px-3 pb-4 pt-5">
            <Gauge
              part={margin}
              steps={[0.2, 0.4, 0.6, 0.8, 1]}
              format={(v) => `${Math.round(v * 100)}%`}
              lit={margin !== null && margin > 0 ? 'green' : 'red'}
              label={`${t('dash.kpiProfit')}: ${fmt(kpis.profit)}${margin === null ? '' : `, ${t('dash.marginOf', { p: pct(kpis.profit, kpis.revenue) })}`}`}
            >
              <p className="text-adm-ink"><Figure text={fmt(kpis.profit)} className="block text-[clamp(34px,10.5vw,50px)] leading-none [&>span]:mt-1.5 [&>span]:block" unit="text-[14px]" /></p>
              <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 text-[12px] text-adm-dim">
                {margin !== null && t('dash.marginOf', { p: pct(kpis.profit, kpis.revenue) })}
                {prev && <Delta current={kpis.profit} previous={prev.profit} label={prevHint} />}
              </p>
            </Gauge>
            {showMulti && (
              <p className="fin-fade flex flex-wrap justify-center gap-x-5 gap-y-1 text-[13px] tabular-nums text-adm-soft">
                {inOtherCurrencies(kpis.profit).map((v) => <span key={v}>{v}</span>)}
              </p>
            )}
          </div>
          <div className={`${TILES} grid-cols-2 sm:grid-cols-3`}>
            <Tile
              label={t('dash.kpiRevenue')} value={fmt(kpis.revenue)} accent={FIN_COLORS.income}
              alt={showMulti ? inOtherCurrencies(kpis.revenue) : undefined}
              delta={prev && <Delta current={kpis.revenue} previous={prev.revenue} label={prevHint} />}
            />
            <Tile
              label={t('dash.kpiExpenses')} value={fmt(kpis.expense)} accent={FIN_COLORS.expense}
              hint={kpis.revenue > 0 ? t('dash.ofRevenue', { p: pct(kpis.expense, kpis.revenue) }) : undefined}
              alt={showMulti ? inOtherCurrencies(kpis.expense) : undefined}
              // Spending more is not an improvement, so the colours invert.
              delta={prev && <Delta current={kpis.expense} previous={prev.expense} goodWhen="down" label={prevHint} />}
            />
            <Tile
              className="max-sm:col-span-2"
              label={t('dash.kpiOutstanding')} value={fmt(kpis.outstanding)}
              hint={kpis.overdue > 0 ? t('dash.overdueHint', { v: fmt(kpis.overdue) }) : t('dash.hintOutstanding')}
              hintAlert={kpis.overdue > 0}
              alt={showMulti ? inOtherCurrencies(kpis.outstanding) : undefined}
            />
          </div>
        </Panel>

        {/* Income vs expense by month */}
        <Panel glow className="lg:col-span-7">
          <PanelHead
            className="mb-5"
            title={t('dash.byMonth')}
            action={<Link href={books.href(calendarPath(chartMonth))} className={button('pill', 'text-[13px]')}><Icon name="calendar-blank" size={15} />{t('dash.byMonthHint')}</Link>}
          />
          <MonthlyBars
            data={sum.monthly}
            currency={baseCurrency}
            selected={chartMonth}
            onSelect={pickMonth}
            pins={pins}
            aside={due > 0 && !later ? (
              <div className="fin-pop w-[252px] rounded-adm bg-adm-card p-3 shadow-adm-lg">
                <div className="flex items-center gap-3">
                  <IconTile name="bell" size={44} className="shadow-adm" />
                  <div>
                    <p className="text-[12px] text-adm-dim">{t('nav.recurring')}</p>
                    <p className="text-[24px] font-light leading-tight text-adm-ink">{due}</p>
                  </div>
                </div>
                <p className="mt-3 text-[14px] leading-snug text-adm-ink">{t('rec.dueBanner', { n: due })}</p>
                <p className="mt-1 text-[12px] leading-snug text-adm-dim">{t('rec.dueBannerHint')}</p>
                <div className="mt-3 grid grid-cols-2 gap-[3px]">
                  <Button look="calm" onClick={() => setLater(true)} className="px-2 text-[13px]">{t('rec.later')}</Button>
                  <Link href="/login/finance/recurring" className={button('main', 'px-2 text-[13px]')}>{t('rec.viewAll')}</Link>
                </div>
              </div>
            ) : undefined}
          />
        </Panel>

        <Panel flush className="flex flex-col p-1 lg:col-span-7">
          <PanelHead className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4" title={t('dash.insights')} />
          <div className={`${TILES} flex-1 grid-cols-2 md:grid-cols-4`}>
            <Insight title={t('dash.activeProjects')} value={String(kpis.activeProjects)} href={books.href('/projects')} glow="green" />
            <Insight title={t('dash.clients')} value={String(kpis.totalClients)} href={books.href('/clients')} glow="blue" />
            <Insight title={t('dash.transactions')} value={String(sum.totalTransactions ?? sum.recentTransactions.length)} href={books.href('/transactions')} glow="yellow" />
            <Insight title={t(books.archived ? 'books.revenueTo' : 'books.revenueFrom', { year: books.year ?? books.from.slice(0, 4) })} value={fmt(kpis.revenueAllTime)} href={books.href('/reports')} glow="red" small />
          </div>
        </Panel>

        <Panel flush className="p-1 lg:col-span-5">
          <PanelHead className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4" title={t('dash.projByStatus')} />
          <HBars items={statusItems} currency={baseCurrency} emptyText={t('dash.noProjects')} />
        </Panel>

        {/* Overdue receivables — only when there is something to chase */}
        {sum.overdueProjects?.length > 0 && (
          <Panel flush className="p-1 lg:col-span-12">
            <PanelHead
              className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4"
              title={t('dash.overdueTitle')}
              action={<span className="flex items-center gap-2 text-adm-red-ink"><Icon name="warning" size={16} /><Figure text={fmt(kpis.overdue)} className="text-[24px] leading-none" unit="text-[13px]" /></span>}
            />
            <div className={`${TILES} ${sum.overdueProjects.length > 1 ? 'md:grid-cols-2' : ''}`}>
              {sum.overdueProjects.map((p) => (
                <div key={p.id} className={`${TILE} adm-glow-red flex items-center gap-4 px-4 py-3`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] text-adm-ink">{p.title}</p>
                    <p className="truncate text-[12px] text-adm-dim">
                      {p.client || t('dash.unassignedClient')} · {t('dash.due', { d: p.dueDate })}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="whitespace-nowrap text-[14px] tabular-nums text-adm-ink">{fmt(p.outstanding)}</p>
                    <p className="whitespace-nowrap text-[12px] text-adm-red-ink">{t('dash.daysLate', { n: p.daysLate })}</p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        <Panel flush className="p-1 lg:col-span-6">
          <PanelHead
            className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4"
            title={t('dash.clientsInPeriod')}
            action={clientItems.length > 0 && <span className="pt-1.5 text-[12px] tabular-nums text-adm-dim">{t('dash.clientsCount', { n: clientItems.length })} · {fmt(clientTotal)}</span>}
          />
          {/* Every client, not a top five — but scrolling inside the card, so a
              good month can't stretch the page past the panel beside it. */}
          <div className="max-h-[382px] overflow-y-auto rounded-adm">
            <HBars items={clientItems} currency={baseCurrency} emptyText={t('dash.noIncome')} />
          </div>
        </Panel>
        <Panel flush className="p-1 lg:col-span-6">
          <PanelHead className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4" title={t('dash.expenseMix')} />
          <div className="max-h-[382px] overflow-y-auto rounded-adm">
            <HBars items={expenseItems} currency={baseCurrency} emptyText={t('dash.noExpenses')} />
          </div>
        </Panel>

        {/* Recent transactions */}
        <Panel flush className="p-1 lg:col-span-12">
          <PanelHead
            className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4"
            title={t('dash.recentTxns')}
            action={<Link href={books.href('/transactions')} className={button('pill', 'text-[13px]')}>{t('common.viewAll')}</Link>}
          />
          {sum.recentTransactions.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-adm-dim">{t('dash.nothingRecorded')}</p>
          ) : (
            <div className="space-y-[3px]">
              {sum.recentTransactions.map((tx) => (
                <div key={tx.id} className={`${TILE} flex items-center gap-3 px-4 py-3`}>
                  {/* Up for money in, down for money out — the arrow has to
                      agree with the +/− sign and the colour beside it, or the
                      row reads as a contradiction at a glance. */}
                  <Triangle up={tx.type === 'income'} className="mx-1" />
                  {/* On a phone the sum goes under the text, beside the date: next
                      to it, there would be room for the client and little more. */}
                  <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5">
                    <p className="col-span-2 line-clamp-6 text-[14px] text-adm-ink [overflow-wrap:anywhere] sm:col-span-1 sm:line-clamp-3">
                      {[tx.client, tx.project, tx.category, tx.note].map((part) => part?.trim()).filter(Boolean).join('\u00A0- ')
                        || t(tx.type === 'income' ? 'txn.payment' : 'txn.expense')}
                    </p>
                    <p className="text-[12px] text-adm-dim">{tx.date}</p>
                    <span className={`whitespace-nowrap text-[14px] tabular-nums sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:self-center ${tx.type === 'income' ? 'text-adm-green-ink' : 'text-adm-red-ink'}`}>
                      {tx.type === 'income' ? '+' : '−'}{formatMoney(tx.amount, tx.currency, { locale })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
