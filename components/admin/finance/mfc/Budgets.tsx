'use client'

import Link from 'next/link'
import { formatMoney } from '@/lib/finance/money'
import { MFC_BUDGET, budgetTone } from '@/lib/mfc/palette'
import type { Currency } from '@/lib/finance/types'
import type { MfcBudgetLine } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { catLabel } from './shared'
import { Bar, Card, CardHead, CategoryIcon, Empty, Icon, button } from './ui'

/**
 * A category against its monthly cap — a ratio against a limit, so a meter
 * rather than a chart.
 *
 * The colour is a status, and status colour never carries the message alone:
 * every row states the number beside it ("32 000 left", "18 000 over") and a
 * cap that is close or broken has a sign too. The track is the same shape
 * whatever the state, so rows stay comparable down the column.
 */
export function Budgets({ budgets, month, currency }: {
  budgets: MfcBudgetLine[]
  /** YYYY-MM the figures are measured over. */
  month: string
  currency: Currency
}) {
  const { t, lang, locale, month: monthName } = useFinanceLang()
  const money = (v: number) => formatMoney(v, currency, { locale })
  const monthLabel = `${monthName(Number(month.slice(5, 7)) - 1)} ${month.slice(0, 4)}`

  if (budgets.length === 0) {
    return (
      <Card>
        <CardHead title={t('mfc.budgets')} />
        <Empty
          glyph="piggy-bank"
          title={t('mfc.noBudgets')}
          hint={t('mfc.noBudgetsHint')}
          action={<Link href="/admin/mfc/categories" className={button('calm')}>{t('mfc.setLimits')}</Link>}
        />
      </Card>
    )
  }

  return (
    <Card>
      <CardHead
        title={t('mfc.budgets')}
        hint={t('mfc.budgetsHint', { month: monthLabel })}
        action={<Link href="/admin/mfc/categories" className={button('quiet', '-mr-3 -mt-2 px-3 text-[13px]')}>{t('mfc.setUp')}</Link>}
      />
      <ul className="mt-4 space-y-4">
        {budgets.map((b) => {
          const tone = budgetTone(b.ratio)
          const rest = b.limit - b.spent
          return (
            <li key={b.categoryId} className="flex items-center gap-3">
              <CategoryIcon category={b} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[13px] font-medium text-mfc-ink">{catLabel(b, lang, '—')}</span>
                  <span className={`flex shrink-0 items-center gap-1 text-[12px] tabular-nums ${{ under: 'text-mfc-soft', close: 'text-mfc-warn', over: 'text-mfc-bad' }[tone]}`}>
                    {tone !== 'under' && <Icon name="warning" size={12} />}
                    {rest >= 0
                      ? t('mfc.budgetLeft', { amount: money(rest) })
                      : t('mfc.budgetOver', { amount: money(-rest) })}
                  </span>
                </div>
                <div
                  className="my-1.5"
                  role="meter" aria-valuenow={Math.round(b.ratio * 100)} aria-valuemin={0} aria-valuemax={100}
                  aria-label={`${catLabel(b, lang, '—')}: ${money(b.spent)} / ${money(b.limit)}`}
                >
                  <Bar part={b.ratio} color={MFC_BUDGET[tone]} />
                </div>
                <p className="text-[12px] tabular-nums text-mfc-dim">{t('mfc.budgetOf', { spent: money(b.spent), limit: money(b.limit) })}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
