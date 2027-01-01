'use client'

import { Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { formatMoney, txBase } from '@/lib/finance/money'
import { inPeriod } from '@/lib/finance/period'
import type { Currency, FinanceSettings } from '@/lib/finance/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useLoad } from '@/components/admin/finance/useLoad'
import { DownloadLink } from '@/components/admin/finance/DownloadLink'
import { AddButton, PageHead, Waiting } from '@/components/admin/finance/mfc/MfcNav'
import { QuickAdd, useQuickAdd } from '@/components/admin/finance/mfc/QuickAdd'
import { PeriodStrip, useMfcPeriod } from '@/components/admin/finance/mfc/PeriodStrip'
import { ExpenseList } from '@/components/admin/finance/mfc/ExpenseList'
import { ExpenseTable } from '@/components/admin/finance/mfc/ExpenseTable'
import { Button, FIELD, Icon, Page, SelectField, button } from '@/components/admin/finance/mfc/ui'
import { catLabel, resolveWindow, windowQuery } from '@/components/admin/finance/mfc/shared'

const WIDTH = 1080

interface Ledger {
  expenses: MfcExpense[]
  categories: MfcCategory[]
  baseCurrency: Currency
  rates: Partial<Record<Currency, number>>
}

export default function MfcExpensesPage() {
  // useSearchParams needs a Suspense boundary to keep the route static-safe.
  return <Suspense><Expenses /></Suspense>
}

function Expenses() {
  const { t, lang, locale } = useFinanceLang()
  const [data, setData] = useState<Ledger | null>(null)
  const [period, setPeriod] = useMfcPeriod()
  const [query, setQuery] = useState('')

  // The category is in the address: the overview links to one, Back returns
  // from it, and a reload keeps it.
  const category = useSearchParams().get('category') ?? ''
  const setCategory = (id: string) =>
    window.history.replaceState(null, '', id ? `?category=${encodeURIComponent(id)}` : window.location.pathname)

  const { state, load } = useLoad<[Ledger]>(period && ['/api/finance/mfc/ledger'], setData)
  const { add, edit, sheet } = useQuickAdd(load)

  const settings: FinanceSettings | null = useMemo(
    () => (data ? { baseCurrency: data.baseCurrency, rates: data.rates, autoRates: false, updatedAt: '' } : null),
    [data],
  )

  // The picker only says WHICH preset is on; its from/to stay empty, and an
  // empty bound means "unbounded" to inPeriod — so filtering on it directly
  // let every preset list the whole ledger, and the screen disagreed with the
  // dashboard beside it.
  const range = useMemo(() => resolveWindow(period ?? { preset: 'month', from: '', to: '' }), [period])

  // Filtering is done here rather than server-side: the whole ledger is a
  // personal one, it is already loaded, and typing that filters without a
  // round trip is the difference between usable and not on a phone.
  const filtered = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    const byId = new Map(data.categories.map((c) => [c.id, c]))
    return data.expenses.filter((e) => {
      if (!inPeriod(e.date, range)) return false
      if (category === 'none' ? e.categoryId !== null : category && e.categoryId !== category) return false
      if (!q) return true
      const c = e.categoryId ? byId.get(e.categoryId) : undefined
      return `${c?.name ?? ''} ${c?.nameRu ?? ''} ${e.note} ${e.amount}`.toLowerCase().includes(q)
    })
  }, [data, range, category, query])

  const total = useMemo(
    () => (settings ? filtered.reduce((s, e) => s + (txBase(e, settings).value ?? 0), 0) : 0),
    [filtered, settings],
  )

  if (state !== 'ready' || !data || !settings || !period) {
    return <Waiting title={t('mfc.allExpenses')} width={WIDTH} blocks={['h-14', 'h-96']} onRetry={state === 'failed' ? load : undefined} />
  }

  const cur = data.baseCurrency
  // Same resolved window the list is showing, so the file matches the screen.
  const exportQuery = new URLSearchParams(windowQuery(range))
  if (category) exportQuery.set('category', category)
  if (query.trim()) exportQuery.set('q', query.trim())

  const narrowed = Boolean(category || query.trim())
  const nothing = data.expenses.length === 0
    ? { emptyTitle: t('mfc.empty'), emptyHint: t('mfc.emptyHint') }
    : narrowed
      ? { emptyTitle: t('mfc.nothingFound'), emptyHint: t('mfc.nothingFoundHint') }
      : { emptyTitle: t('mfc.emptyPeriod'), emptyHint: t('mfc.emptyPeriodHint') }
  const rows = { expenses: filtered, categories: data.categories, settings, onEdit: edit, ...nothing }

  return (
    <Page width={WIDTH}>
      <PageHead
        title={t('mfc.allExpenses')}
        sub={(
          <>
            <span className="font-semibold tabular-nums text-mfc-ink">{formatMoney(total, cur, { locale })}</span>
            {' · '}{t('mfc.showing', { n: filtered.length, total: data.expenses.length })}
          </>
        )}
        action={<AddButton onClick={add} />}
      />
      <PeriodStrip value={period} onChange={setPeriod} />

      <div className="mb-5 flex flex-wrap gap-2">
        <span className="relative min-w-0 flex-1 basis-full sm:basis-56">
          <Icon name="magnifying-glass" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mfc-dim" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('mfc.search')}
            aria-label={t('mfc.search')}
            className={`${FIELD} sm:!h-10 !pl-10 [&::-webkit-search-cancel-button]:hidden`}
          />
        </span>
        <SelectField value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('mfc.category')} className="min-w-0 flex-1 sm:max-w-[220px] sm:[&>select]:!h-10">
          <option value="">{t('mfc.filterAll')}</option>
          {data.categories.map((c) => <option key={c.id} value={c.id}>{catLabel(c, lang, c.name)}</option>)}
          <option value="none">{t('mfc.uncategorised')}</option>
        </SelectField>
        {narrowed && (
          <Button look="quiet" onClick={() => { setCategory(''); setQuery('') }} className="px-3"><Icon name="x" size={14} />{t('mfc.clearFilters')}</Button>
        )}
        <DownloadLink href={`/api/finance/mfc/export?${exportQuery.toString()}`} className={button('calm')}>
          <Icon name="download-simple" />{t('mfc.export')}
        </DownloadLink>
      </div>

      {/* One ledger, two shapes. The table is the point of a desktop: the
          payment method, the note and the amount each get a column, so a
          question like "what went on the card" is answered by reading down
          one strip. A phone has no width to spare for columns, so it keeps
          the list, where those same fields are stacked per row. */}
      <div className="md:hidden"><ExpenseList {...rows} stickyDays /></div>
      <div className="hidden md:block"><ExpenseTable {...rows} /></div>

      <QuickAdd {...sheet} categories={data.categories} baseCurrency={cur} />
    </Page>
  )
}
