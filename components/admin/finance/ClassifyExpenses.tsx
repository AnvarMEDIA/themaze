'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Modal } from './Modal'
import { formatMoney } from '@/lib/finance/money'
import { EXPENSE_KINDS, type Currency, type ExpenseKind } from '@/lib/finance/types'
import { isSure } from '@/lib/finance/expenseKind'
import { send, unlockHref } from './access'
import { Blank, Button, FIELD, SelectField, TILES } from '../ui'
import { useFinanceLang } from './lang'
import { LoadError } from './LoadError'
import type { LoadState } from './useLoad'

interface Row {
  id: string
  date: string
  amount: number
  currency: Currency
  category: string
  note: string
  suggestedKind: ExpenseKind
  suggestedPayee: string
  reason: 'keyword' | 'known-payee' | 'name-like' | 'none'
}

const REASON_KEY: Record<Row['reason'], string> = {
  keyword: 'cls.reasonKeyword',
  'known-payee': 'cls.reasonKnown',
  'name-like': 'cls.reasonName',
  none: 'cls.reasonNone',
}

/**
 * Sorting the back catalogue of expenses into the new taxonomy.
 *
 * Every row is shown with the suggestion and the reason behind it, editable,
 * and ticked one by one. A keyword guess is not allowed to become a stored
 * fact without someone looking at it — these are the books.
 */
export function ClassifyExpenses({
  open, onClose, onDone,
}: {
  open: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { t, locale, tKind } = useFinanceLang()
  const [rows, setRows] = useState<Row[]>([])
  const [chosen, setChosen] = useState<Record<string, { kind: ExpenseKind; payee: string; on: boolean }>>({})
  const [state, setState] = useState<LoadState>('loading')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setState('loading')
    const res = await send('/api/finance/expenses/classify', { cache: 'no-store' })
    if (res.status === 401) { window.location.href = unlockHref(); return }
    const data = res.ok ? (await res.json().catch(() => null)) as { rows: Row[] } | null : null
    if (!data) { setState('failed'); return }
    setRows(data.rows)
    setChosen(Object.fromEntries(data.rows.map((r) => [
      r.id,
      // Ticked only where a word or a known payee speaks for the suggestion.
      // "It looks like a name" is for the person to agree to, not to notice.
      { kind: r.suggestedKind, payee: r.suggestedPayee, on: isSure(r.reason) },
    ])))
    setState('ready')
  }, [])

  useEffect(() => { if (open) load() }, [open, load])

  const selected = useMemo(() => rows.filter((r) => chosen[r.id]?.on), [rows, chosen])

  const setAll = (on: boolean) =>
    setChosen((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { ...v, on }])))

  const apply = async () => {
    if (selected.length === 0) return
    setBusy(true)
    try {
      const res = await send('/api/finance/expenses/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: selected.map((r) => ({
            id: r.id,
            expenseKind: chosen[r.id].kind,
            payee: chosen[r.id].payee.trim() || undefined,
          })),
        }),
      })
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) { toast.error(t('cls.applyFail')); return }
      const data = (await res.json()) as { applied: number }
      toast.success(t('cls.applied', { n: data.applied }))
      onDone()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('cls.title')}>
      <p className="mb-4 text-[13px] leading-relaxed text-adm-dim">{t('cls.intro')}</p>

      {state === 'failed' ? <LoadError onRetry={load} /> : state === 'loading' ? <Blank className="h-64" /> : rows.length === 0 ? (
        <p className="py-8 text-center text-[14px] text-adm-dim">{t('cls.nothing')}</p>
      ) : (
        <>
          <div className="mb-2 flex items-center gap-1.5">
            <Button look="calm" onClick={() => setAll(true)} className="!px-3 text-[13px]">{t('cls.selectAll')}</Button>
            <Button look="calm" onClick={() => setAll(false)} className="!px-3 text-[13px]">{t('cls.selectNone')}</Button>
            <span className="ml-auto text-[13px] tabular-nums text-adm-dim">{selected.length} / {rows.length}</span>
          </div>

          <div className={`${TILES} max-h-[46vh] overflow-y-auto rounded-adm`}>
            {rows.map((r) => {
              const c = chosen[r.id]
              if (!c) return null
              const put = (change: Partial<typeof c>) => setChosen((s) => ({ ...s, [r.id]: { ...c, ...change } }))
              return (
                <div key={r.id} className="rounded-adm bg-adm-panel p-3">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={c.on} onChange={(e) => put({ on: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-adm-red" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3 text-[14px]">
                        <span className="min-w-0 truncate text-adm-ink">{r.category || t('txn.expense')}</span>
                        <span className="whitespace-nowrap tabular-nums text-adm-red-ink">{formatMoney(r.amount, r.currency, { locale })}</span>
                      </span>
                      <span className="block text-[12px] tabular-nums text-adm-dim">{r.date} · {t(REASON_KEY[r.reason])}</span>
                    </span>
                  </label>
                  {c.on && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2 pl-8">
                      <SelectField value={c.kind} onChange={(e) => put({ kind: e.target.value as ExpenseKind })} aria-label={t('tf.expenseKind')}>
                        {EXPENSE_KINDS.map((k) => <option key={k} value={k}>{tKind(k)}</option>)}
                      </SelectField>
                      <input value={c.payee} onChange={(e) => put({ payee: e.target.value })} placeholder={t('tf.payeePlaceholder')} aria-label={t('tf.payee')} maxLength={120} className={FIELD} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-4">
            <Button look="calm" onClick={onClose}>{t('common.cancel')}</Button>
            <Button onClick={apply} disabled={busy || selected.length === 0}>{busy ? t('cls.applying') : t('cls.apply', { n: selected.length })}</Button>
          </div>
        </>
      )}
    </Modal>
  )
}
