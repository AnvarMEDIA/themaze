'use client'

import { useState } from 'react'
import { formatMoney, txBase } from '@/lib/finance/money'
import type { FinanceSettings } from '@/lib/finance/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { useLoad } from '../useLoad'
import { LoadError } from '../LoadError'
import { ExpenseList } from './ExpenseList'
import { Sheet } from './Sheet'
import { friendlyDate } from './shared'

/** Last day of a YYYY-MM, read with UTC fields so no timezone can shift it. */
function monthEnd(key: string): string {
  const y = Number(key.slice(0, 4))
  const m = Number(key.slice(5, 7))
  return `${key}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
}

/** The window one column of the trend chart stands for. */
export function bucketRange(key: string, granularity: 'day' | 'month'): { from: string; to: string } {
  return granularity === 'month'
    ? { from: `${key}-01`, to: monthEnd(key) }
    : { from: key, to: key }
}

/**
 * What a column of the trend chart was made of.
 *
 * The chart answers "when", and the obvious next question is "on what" — so
 * the column opens. Rows are fetched for that window rather than taken from
 * the summary, which carries only the eight most recent; asking for the whole
 * ledger to fill one day would be a lot of data for a phone to move for a tap.
 *
 * Tapping a row hands it to the edit sheet and closes this one. Two stacked
 * sheets would leave the person unsure which Escape closes what.
 */
export function DayDetail({ open, bucketKey, ...rest }: DetailProps & { open: boolean; bucketKey: string | null }) {
  return open && bucketKey ? <Detail key={bucketKey} bucketKey={bucketKey} {...rest} /> : null
}

interface DetailProps {
  granularity: 'day' | 'month'
  categories: MfcCategory[]
  settings: FinanceSettings
  onClose: () => void
  onEdit: (e: MfcExpense) => void
}

function Detail({
  bucketKey,
  granularity,
  categories,
  settings,
  onClose,
  onEdit,
}: DetailProps & { bucketKey: string }) {
  const { t, locale } = useFinanceLang()
  const [rows, setRows] = useState<MfcExpense[] | null>(null)

  const { from, to } = bucketRange(bucketKey, granularity)
  const { state, load } = useLoad<[MfcExpense[]]>([`/api/finance/mfc/expenses?from=${from}&to=${to}`], setRows)

  const title = granularity === 'month'
    ? new Date(Number(bucketKey.slice(0, 4)), Number(bucketKey.slice(5, 7)) - 1, 1)
        .toLocaleDateString(locale, { month: 'long', year: 'numeric' })
    : friendlyDate(bucketKey, locale, { today: t('mfc.today'), yesterday: t('mfc.yesterday') })

  const total = (rows ?? []).reduce((s, e) => s + (txBase(e, settings).value ?? 0), 0)

  return (
    <Sheet
      label={title}
      onClose={onClose}
      onEscape={onClose}
      head={(
        <>
          <p className="text-[13px] font-medium text-adm-dim">{title}{rows && ` · ${t('mfc.catCount', { n: rows.length })}`}</p>
          <p className="mt-1 text-[26px] font-light leading-none tabular-nums text-adm-ink">
            {rows ? formatMoney(total, settings.baseCurrency, { locale }) : '…'}
          </p>
        </>
      )}
    >
      <div className="p-4 pb-8">
        {state === 'failed' ? <LoadError onRetry={load} /> : rows === null ? (
          <div className="h-24 rounded-adm-lg bg-adm-ink/[0.06] animate-pulse" />
        ) : (
          <ExpenseList
            expenses={rows}
            categories={categories}
            settings={settings}
            // A single day already has its date and its total in the header
            // above; a month's worth still wants them per day.
            bare={granularity === 'day'}
            onEdit={(e) => { onClose(); onEdit(e) }}
            emptyTitle={t('mfc.emptyPeriod')}
            emptyHint={t('mfc.emptyHint')}
          />
        )}
      </div>
    </Sheet>
  )
}
