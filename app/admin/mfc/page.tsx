'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { formatMoney } from '@/lib/finance/money'
import { rangeLabel } from '@/lib/finance/date'
import type { FinanceSettings } from '@/lib/finance/types'
import type { MfcCategory, MfcSummary } from '@/lib/mfc/types'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useLoad } from '@/components/admin/finance/useLoad'
import { AddButton, PageHead, Waiting } from '@/components/admin/finance/mfc/MfcNav'
import { QuickAdd, useQuickAdd } from '@/components/admin/finance/mfc/QuickAdd'
import { PeriodStrip, useMfcPeriod } from '@/components/admin/finance/mfc/PeriodStrip'
import { CategoryBars } from '@/components/admin/finance/mfc/CategoryBars'
import { TrendBars } from '@/components/admin/finance/mfc/TrendBars'
import { DayDetail } from '@/components/admin/finance/mfc/DayDetail'
import { Budgets } from '@/components/admin/finance/mfc/Budgets'
import { ExpenseList } from '@/components/admin/finance/mfc/ExpenseList'
import { Gauge } from '@/components/admin/charts'
import { Button, Card, CardHead, Empty, Figure, Icon, Notice, Page, TILE, TILES, Triangle, button } from '@/components/admin/finance/mfc/ui'
import { catLabel, friendlyDate, resolveWindow, windowQuery } from '@/components/admin/finance/mfc/shared'

export default function MfcDashboard() {
  const { t, lang, locale } = useFinanceLang()
  const [sum, setSum] = useState<MfcSummary | null>(null)
  const [cats, setCats] = useState<MfcCategory[]>([])
  const [period, setPeriod] = useMfcPeriod()
  /** The trend column that has been opened, as its bucket key. */
  const [openBucket, setOpenBucket] = useState<string | null>(null)

  // Resolved here, on the user's clock — see resolveWindow.
  const { state, load } = useLoad<[MfcSummary, MfcCategory[]]>(period && [
    `/api/finance/mfc/summary?${windowQuery(resolveWindow(period))}`, '/api/finance/mfc/categories',
  ], (summary, categories) => {
    setSum(summary)
    setCats(categories)
  })
  const { add, edit, sheet } = useQuickAdd(load)

  // `txBase` needs a settings shape; autoRates is irrelevant to it — the rates
  // that produced these figures are the ones that must price the rows.
  const settings: FinanceSettings | null = useMemo(
    () => (sum ? { baseCurrency: sum.baseCurrency, rates: sum.rates, autoRates: false, updatedAt: '' } : null),
    [sum],
  )

  if (state !== 'ready' || !sum || !settings || !period) {
    return <Waiting title={t('mfc.title')} blocks={['h-56', 'h-96']} onRetry={state === 'failed' ? load : undefined} />
  }

  const cur = sum.baseCurrency
  const money = (v: number) => formatMoney(v, cur, { locale })
  const largestCat = cats.find((c) => c.id === sum.largest?.categoryId)

  return (
    <Page>
      <PageHead title={t('mfc.title')} sub={t('mfc.subtitle', { currency: cur })} action={<AddButton onClick={add} />} />
      <PeriodStrip value={period} onChange={setPeriod} />

      {sum.unratedCurrencies.length > 0 && <Notice>{t('dash.unrated', { list: sum.unratedCurrencies.join(', ') })}</Notice>}

      {/* Until every foreign-currency row carries its own day's rate, the
          totals below can still move. Settled in Finance, for both ledgers. */}
      {sum.unlockedFxCount > 0 && (
        <Notice action={<Link href="/admin/finance/settings" className={button('calm')}>{t('fx.run')}</Link>}>
          {t('dash.fxUnlocked', { n: sum.unlockedFxCount })}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
        {/* The one number this screen is opened for. */}
        <Card flush glow={!sum.previous} className={`flex flex-col p-1 ${sum.count ? 'lg:col-span-5' : 'lg:col-span-12'} ${sum.previous ? 'adm-glow-arc [--arc-from:var(--a-green)] [--arc-to:var(--a-red)]' : ''}`}>
          <CardHead className="px-3 pt-3 sm:px-4 sm:pt-4" title={t('mfc.spentIn')} action={<Link href="/admin/mfc/expenses" className={button('pill', 'text-[13px]')}>{t('mfc.allOfThem')}</Link>} />
          <div className="flex flex-1 flex-col justify-center px-3 py-5">
            <Spent total={sum.total} before={sum.previous} money={money} />
          </div>
          <div className={`${TILES} sm:grid-cols-3`}>
            <Stat label={t('mfc.perDay')} value={money(sum.dailyAverage)} hint={t('mfc.perDayHint')} />
            <Stat label={t('mfc.records')} value={sum.count.toLocaleString(locale)} />
            {sum.largest && (
              <Stat
                label={t('mfc.largest')}
                value={money(sum.largest.amount)}
                hint={[
                  catLabel(largestCat, lang, ''),
                  friendlyDate(sum.largest.date, locale, { today: t('mfc.today'), yesterday: t('mfc.yesterday') }),
                ].filter(Boolean).join(' · ')}
              />
            )}
          </div>
        </Card>

        {sum.count === 0 ? (
          <>
            <Card className="lg:col-span-7">
              <Empty
                glyph="receipt"
                title={t('mfc.emptyPeriod')}
                hint={t('mfc.emptyPeriodHint')}
                action={<Button onClick={add}><Icon name="plus" />{t('mfc.add')}</Button>}
              />
            </Card>
            {sum.budgets.length > 0 && <div className="min-w-0 lg:col-span-5"><Budgets budgets={sum.budgets} month={sum.budgetMonth} currency={cur} /></div>}
          </>
        ) : (
          <>
            <TrendBars buckets={sum.buckets} granularity={sum.granularity} currency={cur} onSelect={setOpenBucket} className="lg:col-span-7" />
            <div className="min-w-0 lg:col-span-7"><CategoryBars categories={sum.categories} total={sum.total} currency={cur} /></div>
            <div className="min-w-0 lg:col-span-5 [&>*]:h-full"><Budgets budgets={sum.budgets} month={sum.budgetMonth} currency={cur} /></div>
            <Card flush className="lg:col-span-12">
              <CardHead
                className="px-3 pt-3 sm:px-4 sm:pt-4"
                title={t('mfc.recent')}
                action={<Link href="/admin/mfc/expenses" className={button('pill', 'text-[13px]')}>{t('mfc.allOfThem')}</Link>}
              />
              <ExpenseList
                expenses={sum.recent}
                categories={cats}
                settings={settings}
                onEdit={edit}
                emptyTitle={t('mfc.empty')}
                emptyHint={t('mfc.emptyHint')}
              />
            </Card>
          </>
        )}
      </div>

      <p className="mt-6 max-w-[640px] text-[12px] leading-relaxed text-adm-dim">{t('mfc.aboutTitle')}. {t('mfc.aboutBody')}</p>

      {/* What a column of the trend chart was made of. */}
      <DayDetail
        open={openBucket !== null}
        bucketKey={openBucket}
        granularity={sum.granularity}
        categories={cats}
        settings={settings}
        onClose={() => setOpenBucket(null)}
        onEdit={edit}
      />
      <QuickAdd {...sheet} categories={cats} baseCurrency={cur} />
    </Page>
  )
}

/** Twice the period before is as far as the arc goes; the percentage goes on. */
const STEPS = [0.25, 0.375, 0.5, 0.75, 1] as const

/** The sum, on a scale where the middle is what the period before came to. */
function Spent({ total, before, money }: { total: number; before: MfcSummary['previous']; money: (v: number) => string }) {
  const { t } = useFinanceLang()
  const change = before && <Change now={total} before={before} money={money} />
  if (!before || before.total < 0.005) {
    return (
      <div className="px-1 sm:px-2">
        <p className="text-adm-ink"><Figure text={money(total)} className="text-[clamp(38px,11vw,60px)] leading-none" /></p>
        {change}
      </div>
    )
  }
  const ratio = total / before.total
  const p = Math.round(ratio * 100)
  return (
    <>
      <Gauge part={ratio / 2} steps={STEPS} format={(v) => `${Math.round(v * 200)}%`} lit={ratio <= 1 ? 'green' : ratio <= 1.2 ? 'yellow' : 'red'} label={t('mfc.ofPrevious', { p })}>
        <p className="text-adm-ink"><Figure text={money(total)} className="block text-[clamp(28px,8.4vw,38px)] leading-none [&>span]:mt-1.5 [&>span]:block" unit="text-[14px]" /></p>
        <p className="mt-2 text-[12px] text-adm-dim">{t('mfc.ofPrevious', { p })}</p>
      </Gauge>
      <div className="flex justify-center">{change}</div>
    </>
  )
}

/**
 * Against the period before, in money. A percentage of a nearly empty month is
 * "↑ 1873%", which frightens and says nothing. Less is green; more is a fact,
 * not an alarm.
 */
function Change({ now, before, money }: {
  now: number
  before: NonNullable<MfcSummary['previous']>
  money: (v: number) => string
}) {
  const { t, locale } = useFinanceLang()
  const diff = now - before.total
  // A period still under way is held against the same days of the one before.
  const range = before.partial ? rangeLabel(before.from, before.to, locale) : t('mfc.inPrev')
  if (Math.abs(before.total) < 0.005) return <p className="mt-3 text-[13px] text-adm-dim">{t('mfc.vsFromNothing')}</p>
  if (Math.abs(diff) < 0.005) return <p className="mt-3 text-[13px] text-adm-dim">{t('mfc.sameAs', { range })}</p>
  return (
    <p className="mt-3 flex items-start gap-2 text-[13px] leading-snug text-adm-soft">
      <Triangle up={diff > 0} good={diff < 0} className="mt-[5px]" />
      <span className="tabular-nums">{t(diff < 0 ? 'mfc.lessBy' : 'mfc.moreBy', { amount: money(Math.abs(diff)), range })}</span>
    </p>
  )
}

/** A line on a phone, where a sum needs the width; a tile on a desktop. */
function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={`${TILE} flex items-center justify-between gap-3 px-4 py-3 sm:flex-col sm:items-start sm:justify-start sm:gap-1`}>
      <span className="min-w-0">
        <span className="block text-[13px] leading-snug text-adm-soft">{label}</span>
        {hint && <span className="block text-[12px] leading-snug text-adm-dim sm:hidden">{hint}</span>}
      </span>
      <Figure text={value} className="shrink-0 !font-light text-[18px] !tracking-[-0.02em] text-adm-ink" unit="text-[12px]" />
      {hint && <span className="text-[12px] leading-snug text-adm-dim max-sm:hidden">{hint}</span>}
    </div>
  )
}
