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
import { Button, Card, Empty, Icon, Notice, Page, button } from '@/components/admin/finance/mfc/ui'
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

      {/* The one number this screen is opened for. */}
      <Card className="mb-4 bg-[radial-gradient(110%_150%_at_0%_0%,rgba(200,255,71,0.09),transparent_55%)] sm:p-6">
        <p className="text-[13px] font-medium text-mfc-soft">{t('mfc.spentIn')}</p>
        <p className="mt-2 text-[clamp(30px,9.4vw,48px)] font-bold leading-none tracking-tight tabular-nums text-mfc-ink">{money(sum.total)}</p>
        {sum.previous && <Change now={sum.total} before={sum.previous} money={money} />}

        <div className="mt-5 grid gap-4 border-t border-mfc-line pt-5 sm:grid-cols-3">
          <Stat icon="gauge" label={t('mfc.perDay')} value={money(sum.dailyAverage)} hint={t('mfc.perDayHint')} />
          <Stat icon="receipt" label={t('mfc.records')} value={sum.count.toLocaleString(locale)} />
          {sum.largest && (
            <Stat
              icon="trophy"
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
        <div className="space-y-4">
          <Card>
            <Empty
              glyph="receipt"
              title={t('mfc.emptyPeriod')}
              hint={t('mfc.emptyPeriodHint')}
              action={<Button onClick={add}><Icon name="plus" />{t('mfc.add')}</Button>}
            />
          </Card>
          {sum.budgets.length > 0 && <Budgets budgets={sum.budgets} month={sum.budgetMonth} currency={cur} />}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="min-w-0 space-y-4 lg:col-span-2">
            <CategoryBars categories={sum.categories} total={sum.total} currency={cur} />
            <TrendBars buckets={sum.buckets} granularity={sum.granularity} currency={cur} onSelect={setOpenBucket} />
          </div>

          <div className="min-w-0 space-y-4">
            <Budgets budgets={sum.budgets} month={sum.budgetMonth} currency={cur} />
            <section>
              <div className="mb-1 flex items-center justify-between gap-3 pl-5">
                <h2 className="text-[15px] font-semibold text-mfc-ink">{t('mfc.recent')}</h2>
                <Link href="/admin/mfc/expenses" className={button('quiet', 'px-3 text-[13px]')}>
                  {t('mfc.allOfThem')}<Icon name="caret-right" size={12} />
                </Link>
              </div>
              <ExpenseList
                expenses={sum.recent}
                categories={cats}
                settings={settings}
                onEdit={edit}
                emptyTitle={t('mfc.empty')}
                emptyHint={t('mfc.emptyHint')}
              />
            </section>
          </div>
        </div>
      )}

      <p className="mt-6 max-w-[640px] text-[12px] leading-relaxed text-mfc-dim">{t('mfc.aboutTitle')}. {t('mfc.aboutBody')}</p>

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
  if (Math.abs(before.total) < 0.005) return <p className="mt-3 text-[13px] text-mfc-dim">{t('mfc.vsFromNothing')}</p>
  if (Math.abs(diff) < 0.005) return <p className="mt-3 text-[13px] text-mfc-dim">{t('mfc.sameAs', { range })}</p>
  return (
    <p className={`mt-3 flex items-start gap-1.5 text-[13px] leading-snug ${diff < 0 ? 'text-mfc-good' : 'text-mfc-soft'}`}>
      <Icon name={diff < 0 ? 'arrow-down' : 'arrow-up'} size={14} className="mt-0.5" />
      <span className="tabular-nums">{t(diff < 0 ? 'mfc.lessBy' : 'mfc.moreBy', { amount: money(Math.abs(diff)), range })}</span>
    </p>
  )
}

/** A line on a phone, where a sum needs the width; a block on a desktop. */
function Stat({ icon, label, value, hint }: { icon: 'gauge' | 'receipt' | 'trophy'; label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3 sm:items-start">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-mfc-ctl bg-mfc-inset text-mfc-soft"><Icon name={icon} size={18} /></span>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 sm:block">
        <div className="min-w-0">
          <p className="text-[13px] leading-snug text-mfc-soft">{label}</p>
          {hint && <p className="text-[12px] leading-snug text-mfc-dim sm:hidden">{hint}</p>}
        </div>
        <p className="shrink-0 text-[16px] font-semibold tabular-nums text-mfc-ink sm:mt-0.5 sm:text-[18px]">{value}</p>
        {hint && <p className="mt-1 text-[12px] leading-snug text-mfc-dim max-sm:hidden">{hint}</p>}
      </div>
    </div>
  )
}
