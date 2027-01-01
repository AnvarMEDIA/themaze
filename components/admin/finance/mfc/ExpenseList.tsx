'use client'

import { useMemo } from 'react'
import { formatMoney, txBase } from '@/lib/finance/money'
import type { FinanceSettings } from '@/lib/finance/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { byDay, catLabel, friendlyDate } from './shared'
import { Card, CategoryIcon, Empty } from './ui'

/**
 * The ledger, grouped by day with a subtotal per day.
 *
 * Each row shows what was actually paid in its own currency, and the base
 * value underneath when the two differ — so a $12 lunch reads as $12, not as
 * a som figure the person never saw.
 */
export function ExpenseList({
  expenses, categories, settings, onEdit, emptyTitle, emptyHint, stickyDays = false, bare = false,
}: {
  expenses: MfcExpense[]
  categories: MfcCategory[]
  settings: FinanceSettings
  onEdit?: (e: MfcExpense) => void
  emptyTitle: string
  emptyHint: string
  /**
   * Rows only, when what is around them already names the day and its total:
   * the day sheet has both in its header, and repeating them one line below
   * reads as a mistake.
   */
  bare?: boolean
  /**
   * Pin the day header while scrolling. Worth it on the full ledger, where a
   * day can run past a screen; wrong in the dashboard's short "recent" panel,
   * where the header simply detaches and rides over the first row.
   */
  stickyDays?: boolean
}) {
  const { t, lang, locale } = useFinanceLang()
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const days = useMemo(() => byDay(expenses, settings), [expenses, settings])
  const base = settings.baseCurrency

  if (expenses.length === 0) return <Card><Empty glyph="receipt" title={emptyTitle} hint={emptyHint} /></Card>

  return (
    // No `overflow-hidden` when the day headers stick: a clipping ancestor
    // becomes the scroll container for anything sticky inside it, and the
    // header was pushed down over the first row it was meant to label. The
    // corners are rounded on the pieces that paint a background.
    <Card as="div" flush className={stickyDays ? '' : 'overflow-hidden'}>
      {days.map((d, n) => (
        <section key={d.date} className={n > 0 ? 'border-t border-mfc-line' : ''}>
          {!bare && (
            <header
              className={`flex items-baseline justify-between gap-3 bg-mfc-card/95 px-5 pb-1.5 pt-3.5 backdrop-blur ${
                // Right under what is pinned above: the admin's header (56) on
                // a phone, and from 640px the section's own bar with its line
                // (57) too; that bar alone once the sidebar takes over.
                stickyDays ? 'sticky top-14 z-10 sm:top-[113px] lg:top-[57px]' : ''
              } ${n === 0 ? 'rounded-t-mfc-card' : ''}`}
            >
              <h3 className="text-[13px] font-semibold text-mfc-soft">
                {friendlyDate(d.date, locale, { today: t('mfc.today'), yesterday: t('mfc.yesterday') })}
              </h3>
              <span className="text-[12px] tabular-nums text-mfc-dim">{formatMoney(d.total, base, { locale })}</span>
            </header>
          )}

          <ul className={bare ? 'p-2' : 'px-2 pb-2'}>
            {d.rows.map((e) => {
              const cat = e.categoryId ? byId.get(e.categoryId) : undefined
              const { value, locked } = txBase(e, settings)
              const Row = onEdit ? 'button' : 'div'
              return (
                <li key={e.id}>
                  <Row
                    {...(onEdit ? { type: 'button' as const, onClick: () => onEdit(e) } : {})}
                    className={`flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left ${
                      onEdit ? 'transition-[background-color,transform] duration-150 ease-out hover:bg-mfc-inset active:scale-[0.99]' : ''
                    }`}
                  >
                    <CategoryIcon category={cat} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[14px] font-medium ${cat ? 'text-mfc-ink' : 'text-mfc-soft'}`}>
                        {catLabel(cat, lang, t('mfc.uncategorised'))}
                      </span>
                      {/* The method leads and the note follows: in the same
                          place on every row, so what was paid in cash can be
                          read straight down. */}
                      <span className="mt-0.5 block truncate text-[12px] text-mfc-dim">
                        {t(`method.${e.method}`)}{e.note && ` · ${e.note}`}
                      </span>
                    </span>

                    <span className="shrink-0 text-right">
                      <span className="block text-[14px] font-semibold tabular-nums text-mfc-ink">
                        {formatMoney(e.amount, e.currency, { locale })}
                      </span>
                      {e.currency !== base && (
                        <span
                          className="mt-0.5 block text-[12px] tabular-nums text-mfc-dim"
                          title={locked
                            ? t('tf.fxLocked', { rate: e.fxRate ?? '—', date: e.fxDate ?? '—' })
                            : t('tf.fxFloating')}
                        >
                          {value === null ? '—' : formatMoney(value, base, { locale })}
                          {!locked && <span className="ml-1 text-mfc-warn" aria-hidden="true">~</span>}
                        </span>
                      )}
                    </span>
                  </Row>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Card>
  )
}
