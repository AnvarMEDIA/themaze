'use client'

import Link from 'next/link'
import { formatMoney } from '@/lib/finance/money'
import { MFC_BUDGET, budgetTone } from '@/lib/mfc/palette'
import type { Currency } from '@/lib/finance/types'
import type { MfcBudgetLine } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { catLabel } from './shared'
import { Card, CardHead, CategoryIcon, Empty, Icon, TILE, button } from './ui'
import { fillOf } from '../../ui'

/**
 * A category against its monthly cap — a ratio against a limit, so a meter
 * rather than a chart: the row fills up as the cap does.
 *
 * The colour is a status, and status colour never carries the message alone:
 * every row states the number beside it ("32 000 left", "18 000 over") and a
 * cap that is close or broken has a sign too.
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
          action={<Link href="/login/mfc/categories" className={button('calm')}>{t('mfc.setLimits')}</Link>}
        />
      </Card>
    )
  }

  return (
    <Card flush className="p-1">
      <CardHead
        className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4"
        title={t('mfc.budgets')}
        hint={t('mfc.budgetsHint', { month: monthLabel })}
        action={<Link href="/login/mfc/categories" className={button('pill', 'text-[13px]')}>{t('mfc.setUp')}</Link>}
      />
      <ul className="space-y-[3px]">
        {budgets.map((b) => {
          const state = budgetTone(b.ratio)
          const rest = b.limit - b.spent
          return (
            <li key={b.categoryId} className={`relative flex min-h-[60px] items-center gap-3 overflow-hidden px-4 py-2.5 ${TILE}`}>
              <span
                className="absolute inset-y-0 left-0 rounded-adm"
                style={{ width: `${Math.min(b.ratio, 1) * 100}%`, background: fillOf(MFC_BUDGET[state]) }}
                role="meter" aria-valuenow={Math.round(b.ratio * 100)} aria-valuemin={0} aria-valuemax={100}
                aria-label={`${catLabel(b, lang, '—')}: ${money(b.spent)} / ${money(b.limit)}`}
              />
              <span className="relative"><CategoryIcon category={b} size={34} /></span>
              <span className="relative min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[14px] text-adm-ink">{catLabel(b, lang, '—')}</span>
                  <span className={`flex shrink-0 items-center gap-1 text-[12px] tabular-nums ${state === 'under' ? 'text-adm-soft' : 'text-adm-ink'}`}>
                    {state !== 'under' && <Icon name="warning" size={12} />}
                    {rest >= 0
                      ? t('mfc.budgetLeft', { amount: money(rest) })
                      : t('mfc.budgetOver', { amount: money(-rest) })}
                  </span>
                </span>
                <span className="mt-0.5 block text-[12px] tabular-nums text-adm-soft">{t('mfc.budgetOf', { spent: money(b.spent), limit: money(b.limit) })}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
