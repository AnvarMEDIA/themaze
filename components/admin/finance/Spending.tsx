'use client'

import { useState } from 'react'
import Link from 'next/link'
import { formatMoney } from '@/lib/finance/money'
import type { ExpenseBreakdown } from '@/lib/finance/expenseBreakdown'
import { Blank, Empty, Figure, HEAD, Icon, Panel, PanelHead, TILE, TILES, button, fillOf } from '../ui'
import { useFinanceLang } from './lang'
import { FIN_COLORS } from './tokens'
import { periodQuery, type PeriodValue } from './PeriodPicker'
import { useBooks } from './useBooks'
import { useLoad } from './useLoad'
import { LoadError } from './LoadError'

/**
 * Where the money went, by kind and by who was paid.
 *
 * A kind expands to the people or vendors inside it, because that is the shape
 * of the question: "we spent 40M on payroll" is only useful next to "of which
 * Islom 12M". Unclassified is shown as its own row, grey — work still to do,
 * not a category of spending.
 */
export function Spending({ period }: { period: PeriodValue }) {
  const { t, locale, tKind } = useFinanceLang()
  const books = useBooks()
  const [data, setData] = useState<ExpenseBreakdown | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const { state, load } = useLoad<[ExpenseBreakdown]>([books.api(`/expenses?${periodQuery(period)}`)], setData)

  if (state === 'failed') return <LoadError onRetry={load} />
  if (state === 'loading' || !data) return <Blank className="h-64" />

  const cur = data.baseCurrency
  const money = (v: number) => formatMoney(v, cur, { locale })
  const compact = (v: number) => formatMoney(v, cur, { compact: true, locale })

  return (
    <Panel flush className="p-1">
      <PanelHead
        className={HEAD}
        title={t('exp.title')}
        hint={t('exp.subtitle', { currency: cur })}
        action={
          <p className="sm:text-right">
            <span className="block text-[12px] text-adm-dim">{t('exp.total')}</span>
            <Figure text={compact(data.total)} className="text-[24px] leading-tight text-adm-ink" unit="text-[13px]" />
          </p>
        }
      />

      {data.unratedCurrencies?.length > 0 && (
        <p className="px-3 pb-3 text-[12px] text-adm-yellow-ink sm:px-4">{t('dash.unrated', { list: data.unratedCurrencies.join(', ') })}</p>
      )}

      {data.kinds.length === 0 ? <Empty title={t('exp.empty')} hint={t('exp.emptyHint')} /> : (
        <div className={TILES}>
          {data.kinds.map((k) => {
            const isOpen = open === k.kind
            const unsorted = k.kind === 'unclassified'
            return (
              <div key={k.kind} className={`${TILE} overflow-hidden`}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : k.kind)}
                  aria-expanded={isOpen}
                  className="relative flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]"
                >
                  {/* As far across as its part of the whole. */}
                  {k.total > 0 && <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-adm" style={{ width: `${Math.max(k.share * 100, 2.5)}%`, background: fillOf(unsorted ? FIN_COLORS.none : FIN_COLORS.expense) }} />}
                  <span className="relative min-w-0 flex-1">
                    <span className="block text-[14px] leading-snug text-adm-ink">{tKind(k.kind)}</span>
                    <span className="block text-[12px] tabular-nums text-adm-soft">
                      {t('exp.share', { p: Math.round(k.share * 100) })} · {t('exp.payments', { n: k.count })}
                    </span>
                  </span>
                  <span className="relative shrink-0 text-[14px] tabular-nums text-adm-ink">{money(k.total)}</span>
                  <Icon name="caret-down" size={14} className={`relative text-adm-soft transition-transform duration-150 ease-out ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                {isOpen && (
                  <div className="fin-fade px-4 pb-2">
                    {k.payees.length === 0 ? (
                      <p className="py-3 text-[13px] text-adm-dim">{t('exp.emptyHint')}</p>
                    ) : k.payees.map((p) => (
                      <div key={p.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-adm-line py-2.5">
                        <span className="min-w-0 flex-1 basis-40">
                          <span className="block text-[14px] leading-snug text-adm-ink">{p.name}</span>
                          <span className="block text-[12px] tabular-nums text-adm-dim">
                            {t('exp.payments', { n: p.count })} · {t('exp.lastPaid', { date: p.lastDate })}
                          </span>
                        </span>
                        <span className="text-[14px] tabular-nums text-adm-red-ink">{money(p.total)}</span>
                        {/* Straight from a total to the rows behind it. */}
                        <Link href={books.href(`/transactions?kind=${encodeURIComponent(k.kind)}&payee=${encodeURIComponent(p.key)}`)} className={button('calm', 'text-[13px]')}>
                          {t('exp.viewRows')}<Icon name="arrow-up-right" size={13} />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}
