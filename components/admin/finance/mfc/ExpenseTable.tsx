'use client'

import { useMemo } from 'react'
import { formatMoney, txBase } from '@/lib/finance/money'
import type { FinanceSettings, PaymentMethod } from '@/lib/finance/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { byDay, catLabel, friendlyDate } from './shared'
import { Card, CategoryIcon, Empty, Icon } from './ui'

export const METHOD_ICON = {
  bank: 'bank', cash: 'money', card: 'credit-card', crypto: 'currency-btc', other: 'dots-three',
} as const satisfies Record<PaymentMethod, string>

/**
 * The ledger as a table — the wide-screen view of the same rows the phone
 * shows as a list.
 *
 * In a table the payment method gets a column: "what did I pay in cash this
 * month" is then a glance down one strip of the screen, which is the whole
 * reason to spend the extra width a desktop has.
 *
 * Days still group, with the day's total on the group line, so the date is
 * stated once per day instead of repeating down a column.
 */
export function ExpenseTable({ expenses, categories, settings, onEdit, emptyTitle, emptyHint }: {
  expenses: MfcExpense[]
  categories: MfcCategory[]
  settings: FinanceSettings
  onEdit: (e: MfcExpense) => void
  emptyTitle: string
  emptyHint: string
}) {
  const { t, lang, locale } = useFinanceLang()
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const days = useMemo(() => byDay(expenses, settings), [expenses, settings])
  const base = settings.baseCurrency

  if (expenses.length === 0) return <Card><Empty glyph="receipt" title={emptyTitle} hint={emptyHint} /></Card>

  // No `overflow-hidden` on the card: a clipping ancestor would become the
  // scroll container for the pinned header row and strand it inside the box.
  return (
    <Card as="div" flush className="pb-2">
      <table className="w-full border-separate border-spacing-0 text-[14px]">
        <thead>
          <tr className="text-left text-[12px] text-mfc-dim">
            {/* Sticky on the cells rather than the row — the row-level version
                is ignored by parts of Safari. The offset is where the MFC bar
                ends. */}
            {[
              { key: 'cat',    label: t('mfc.category'),   cls: 'pl-5 pr-3 w-[34%] rounded-tl-mfc-card' },
              { key: 'method', label: t('mfc.colMethod'),  cls: 'px-3 w-[18%]' },
              { key: 'note',   label: t('mfc.note'),       cls: 'px-3' },
              { key: 'amount', label: t('txns.colAmount'), cls: 'pl-3 pr-5 text-right whitespace-nowrap rounded-tr-mfc-card' },
            ].map((c) => (
              <th
                key={c.key}
                className={`sticky top-[113px] z-10 border-b border-mfc-line bg-mfc-card/95 py-3 font-medium backdrop-blur lg:top-[57px] ${c.cls}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>

        {days.map((d, n) => (
          <tbody key={d.date}>
            <tr>
              <th scope="colgroup" colSpan={3} className={`px-5 pb-1.5 pt-4 text-left text-[13px] font-semibold text-mfc-soft ${n > 0 ? 'border-t border-mfc-line' : ''}`}>
                {friendlyDate(d.date, locale, { today: t('mfc.today'), yesterday: t('mfc.yesterday') })}
              </th>
              <td className={`px-5 pb-1.5 pt-4 text-right text-[12px] tabular-nums text-mfc-dim ${n > 0 ? 'border-t border-mfc-line' : ''}`}>
                {formatMoney(d.total, base, { locale })}
              </td>
            </tr>

            {d.rows.map((e) => {
              const cat = e.categoryId ? byId.get(e.categoryId) : undefined
              const { value, locked } = txBase(e, settings)
              return (
                <tr
                  key={e.id}
                  onClick={() => onEdit(e)}
                  tabIndex={0}
                  onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onEdit(e) } }}
                  className="cursor-pointer transition-colors duration-150 hover:bg-mfc-inset focus-visible:bg-mfc-inset focus-visible:-outline-offset-2"
                >
                  <td className="py-2 pl-5 pr-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <CategoryIcon category={cat} size={34} />
                      <span className={`truncate font-medium ${cat ? 'text-mfc-ink' : 'text-mfc-soft'}`}>{catLabel(cat, lang, t('mfc.uncategorised'))}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[13px] text-mfc-soft">
                    <span className="flex items-center gap-2"><Icon name={METHOD_ICON[e.method]} size={15} className="text-mfc-dim" />{t(`method.${e.method}`)}</span>
                  </td>
                  <td className="px-3 py-2 text-[13px] text-mfc-soft">
                    <span className="block max-w-[300px] truncate" title={e.note || undefined}>{e.note}</span>
                  </td>
                  <td className="whitespace-nowrap py-2 pl-3 pr-5 text-right">
                    <span className="font-semibold tabular-nums text-mfc-ink">{formatMoney(e.amount, e.currency, { locale })}</span>
                    {e.currency !== base && (
                      <span
                        className="block text-[12px] tabular-nums text-mfc-dim"
                        title={locked
                          ? t('tf.fxLocked', { rate: e.fxRate ?? '—', date: e.fxDate ?? '—' })
                          : t('tf.fxFloating')}
                      >
                        {value === null ? '—' : formatMoney(value, base, { locale })}
                        {!locked && <span className="ml-1 text-mfc-warn" aria-hidden="true">~</span>}
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
    </Card>
  )
}
