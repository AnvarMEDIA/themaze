'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { CURRENCIES, PAYMENT_METHODS, type Currency, type PaymentMethod } from '@/lib/finance/types'
import { CURRENCY_META, formatMoney } from '@/lib/finance/money'
import { MFC_DEFAULT_METHOD } from '@/lib/mfc/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import { send, unlockHref } from '../access'
import { useFinanceLang } from '../lang'
import { LeavePrompt, useLeaveGuard } from '../leaveGuard'
import { useUndoDelete } from '../useUndoDelete'
import { METHOD_ICON } from './ExpenseTable'
import { useAdding } from './MfcNav'
import { Sheet } from './Sheet'
import { CategoryIcon, Chip, FIELD, Icon, Labelled, button, groupDigits, unitOf } from './ui'
import { catLabel, friendlyDate, todayIso, yesterdayIso } from './shared'

/**
 * The entry sheet of a screen: opened empty by `add`, which the + of the phone
 * bar calls too, or over an expense by `edit`. `sheet` is for <QuickAdd>.
 */
export function useQuickAdd(reload: () => unknown) {
  const router = useRouter()
  const { t } = useFinanceLang()
  const undoToast = useUndoDelete()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<MfcExpense | null>(null)

  const add = useCallback(() => { setEditing(null); setOpen(true) }, [])
  const edit = useCallback((e: MfcExpense) => { setEditing(e); setOpen(true) }, [])
  const close = useCallback(() => { setOpen(false); setEditing(null) }, [])
  useAdding(add)

  const remove = useCallback(async (e: MfcExpense) => {
    const res = await send(`/api/finance/mfc/expenses/${e.id}`, { method: 'DELETE' })
    if (res.status === 401) { router.push(unlockHref()); return }
    if (!res.ok) { toast.error(t('toast.deleteFail')); return }
    await undoToast(res, reload)
    close()
    await reload()
  }, [router, t, undoToast, reload, close])

  return { add, edit, sheet: { open, editing, onClose: close, onSaved: reload, onDelete: remove } }
}

/**
 * The entry screen — the one thing that has to be fast, because it is used
 * several times a day and every other feature depends on it being used.
 *
 * Its own keypad rather than a text input: on a phone a numeric field brings
 * up the OS keyboard, which covers the category grid and turns a two-tap
 * action into scrolling. Here the amount, the categories and the save button
 * are on screen together the whole time. On a desktop the physical keyboard
 * still works — digits type, Backspace deletes, Enter saves, Esc closes
 * (asking first when there is something to lose).
 *
 * The day, the way it was paid and the note are one line above the keypad:
 * always seen, already right most of the time, and a tap opens all three.
 */
export function QuickAdd({
  open,
  onClose,
  categories,
  baseCurrency,
  editing,
  onSaved,
  onDelete,
}: {
  open: boolean
  onClose: () => void
  categories: MfcCategory[]
  baseCurrency: Currency
  /** Present when editing an existing row rather than adding a new one. */
  editing?: MfcExpense | null
  onSaved: () => unknown
  /**
   * Removing the row being edited. Lives here rather than on the list, so
   * there is one place to delete from wherever a row was opened — the ledger,
   * or a day out of the chart.
   */
  onDelete?: (e: MfcExpense) => void | Promise<void>
}) {
  const { t, lang, locale } = useFinanceLang()

  const [digits, setDigits] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [currency, setCurrency] = useState<Currency>(baseCurrency)
  const [date, setDate] = useState(todayIso())
  const [note, setNote] = useState('')
  const [method, setMethod] = useState<PaymentMethod>(MFC_DEFAULT_METHOD)
  const [busy, setBusy] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
  const top = useRef<HTMLDivElement>(null)

  // An expense keeps the category it has even after that one was archived.
  const pickable = useMemo(
    () => categories.filter((c) => !c.archived || c.id === editing?.categoryId),
    [categories, editing],
  )
  const decimals = CURRENCY_META[currency].decimals

  /** The keypad builds a digit string; the value is that string as money. */
  const amount = useMemo(() => {
    if (!digits) return 0
    const n = Number(digits)
    return Number.isFinite(n) ? n : 0
  }, [digits])

  const reset = useCallback((keepContext: boolean) => {
    setDigits('')
    setNote('')
    if (!keepContext) {
      setCategoryId(null)
      setCurrency(baseCurrency)
      setDate(todayIso())
      setMethod(MFC_DEFAULT_METHOD)
      setShowDetail(false)
    }
  }, [baseCurrency])

  // Re-seed whenever the sheet opens, so a half-typed amount from last time
  // never becomes a wrong entry this time.
  useEffect(() => {
    if (!open) return
    if (editing) {
      setDigits(String(editing.amount))
      setCategoryId(editing.categoryId)
      setCurrency(editing.currency)
      setDate(editing.date)
      setNote(editing.note)
      setMethod(editing.method)
      setShowDetail(false)
    } else {
      setDigits('')
      setCategoryId(null)
      setCurrency(baseCurrency)
      setDate(todayIso())
      setNote('')
      setMethod(MFC_DEFAULT_METHOD)
      setShowDetail(false)
    }
  }, [open, editing, baseCurrency])

  // Its category may be below the edge of the grid.
  useEffect(() => {
    if (!open || !editing || categoryId !== editing.categoryId) return // one picked here is in sight already
    const grid = top.current?.parentElement
    const on = grid?.querySelector('[data-category][aria-pressed=true]')
    if (grid && on) grid.scrollTop += Math.max(0, on.getBoundingClientRect().bottom - grid.getBoundingClientRect().bottom + 24)
  }, [open, editing, categoryId])

  // A category on its own is one tap to pick again: not worth a question.
  const isDirty = useCallback(() => (editing
    ? digits !== String(editing.amount) || categoryId !== editing.categoryId || currency !== editing.currency ||
      date !== editing.date || note !== editing.note || method !== editing.method
    : Boolean(digits || note.trim())
  ), [editing, digits, categoryId, currency, date, note, method])
  const { asking, tryClose, stay } = useLeaveGuard(open, isDirty, onClose)

  const press = useCallback((key: string) => {
    setDigits((cur) => {
      if (key === 'back') return cur.slice(0, -1)
      if (key === '.') {
        if (decimals === 0 || cur.includes('.')) return cur
        return cur === '' ? '0.' : `${cur}.`
      }
      // A currency with no minor unit takes no fractions; one with them takes
      // two, so a slipped finger can't record 12.3456.
      const [, frac = ''] = cur.split('.')
      if (key === '000') return Number(cur) > 0 && cur.length <= 12 && !cur.includes('.') ? `${cur}000` : cur
      if (cur.includes('.') && frac.length >= decimals) return cur
      if (cur.replace('.', '').length >= 15) return cur
      if (cur === '0' && key !== '.') return key
      return cur + key
    })
  }, [decimals])

  const save = useCallback(async (again: boolean) => {
    if (amount <= 0) { toast.error(t('mfc.needAmount')); return }
    if (!categoryId) { toast.error(t('mfc.needCategory')); return }
    setBusy(true)
    try {
      const body = JSON.stringify({ categoryId, amount, currency, date, note, method })
      const res = await send(
        editing ? `/api/finance/mfc/expenses/${editing.id}` : '/api/finance/mfc/expenses',
        { method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body },
      )
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) throw new Error('save failed')
      toast.success(t('mfc.saved'))
      onSaved()
      // "Save and add another" keeps the category, currency and date: entering
      // a day's receipts is a run of similar rows, not unrelated ones.
      if (again && !editing) reset(true)
      else onClose()
    } catch {
      toast.error(t('toast.saveFail'))
    } finally {
      setBusy(false)
    }
  }, [amount, categoryId, currency, date, note, method, editing, onSaved, onClose, reset, t])

  // Physical keyboard. Ignored while a text field has focus, so typing "5" in
  // the note doesn't also add a digit to the amount.
  useEffect(() => {
    if (!open) return
    // Enter saves, unless Tab has brought the person to a button: then it
    // presses that one. After a click it saves again, wherever focus stayed.
    let tabbed = false
    const onPointer = () => { tabbed = false }
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)
      if (e.key === 'Tab') { tabbed = true; return }
      if (e.key === 'Escape') { if (asking) stay(); else tryClose(); return }
      if (asking) return // Enter and the rest belong to the question
      if (typing) return
      if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault() }
      else if (e.key === '.' || e.key === ',') { press('.'); e.preventDefault() }
      else if (e.key === 'Backspace') { press('back'); e.preventDefault() }
      else if (e.key === 'Enter' && !(tabbed && el?.tagName === 'BUTTON')) { save(false); e.preventDefault() }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, asking, stay, tryClose, press, save])

  if (!open) return null

  const ready = amount > 0 && Boolean(categoryId)
  const shown = groupDigits(digits || '0')
  const friendly = (day: string) => friendlyDate(day, locale, { today: t('mfc.today'), yesterday: t('mfc.yesterday') })

  const openDetail = () => {
    setShowDetail((v) => !v)
    top.current?.parentElement?.scrollTo({ top: 0 })
  }

  return (
    <Sheet
      label={editing ? t('mfc.edit') : t('mfc.add')}
      unsaved={isDirty()}
      onClose={onClose}
      onDismiss={tryClose}
      overlay={asking && <LeavePrompt onStay={stay} onLeave={onClose} />}
      head={(
        <>
          <p className="text-[13px] font-medium text-mfc-dim">{editing ? t('mfc.edit') : t('mfc.amount')}</p>
          <p
            className={`mt-1 truncate font-bold leading-none tabular-nums ${shown.length > 11 ? 'text-[28px]' : 'text-[38px]'} ${digits ? 'text-mfc-ink' : 'text-mfc-dim'}`}
            aria-live="polite"
          >
            {shown}<span className="ml-2 text-[20px] font-semibold text-mfc-dim">{unitOf(currency, lang)}</span>
          </p>
          <div className="mt-3 flex gap-1.5" role="group" aria-label={t('common.currency')}>
            {CURRENCIES.map((c) => <Chip key={c} on={currency === c} onClick={() => setCurrency(c)} className="!h-9 px-3 text-[12px] font-semibold">{c}</Chip>)}
          </div>
        </>
      )}
      // Keypad, Save and Delete are pinned, so finishing an entry never
      // requires scrolling to find the button that does it.
      foot={(
        <>
          <button
            type="button"
            onClick={openDetail}
            aria-expanded={showDetail}
            className="mb-3 flex h-10 w-full items-center gap-2 rounded-mfc-ctl px-1 text-[13px] text-mfc-soft transition-colors duration-150 hover:text-mfc-ink"
          >
            <Icon name="calendar-blank" size={15} className="text-mfc-dim" />{friendly(date)}
            <Icon name={METHOD_ICON[method]} size={15} className="ml-2 text-mfc-dim" />{t(`method.${method}`)}
            <Icon name="note-pencil" size={15} className="ml-2 text-mfc-dim" />
            <span className="min-w-0 truncate">{note.trim() || t('mfc.note')}</span>
            <Icon name={showDetail ? 'caret-down' : 'caret-up'} size={12} className="ml-auto text-mfc-dim" />
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            {/* No tiyin: where the point would be, three zeros — most sums end in them. */}
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', decimals === 0 ? '000' : '.', '0', 'back'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                aria-label={k === 'back' ? t('mfc.backspace') : k}
                className="flex h-12 items-center justify-center rounded-mfc-ctl bg-mfc-inset text-[19px] font-semibold tabular-nums text-mfc-ink
                           transition-[background-color,transform] duration-100 ease-out hover:bg-mfc-raised active:scale-[0.97]"
              >
                {k === 'back' ? <Icon name="backspace" size={22} /> : k}
              </button>
            ))}
          </div>

          <button type="button" onClick={() => save(false)} disabled={!ready || busy} className={button('main', 'mt-3 !h-12 w-full text-[15px] disabled:bg-mfc-raised disabled:text-mfc-soft disabled:opacity-100')}>
            {busy
              ? t('common.saving')
              : ready
                ? <>{t('mfc.save')} · {formatMoney(amount, currency, { locale })}</>
                : amount > 0 ? t('mfc.needCategory') : t('mfc.needAmount')}
          </button>

          {/* One slot, two jobs: adding offers another row, editing offers to
              remove this one. Deliberately below the keypad and quiet — a
              destructive action does not belong beside a grid of big targets
              a thumb is already moving across. */}
          {editing ? (
            <button
              type="button"
              onClick={async () => {
                setBusy(true)
                try { await onDelete?.(editing) } finally { setBusy(false) }
              }}
              disabled={busy || !onDelete}
              className={button('danger', 'mt-1.5 !h-10 w-full text-[13px]')}
            >
              <Icon name="trash" />{t('common.delete')}
            </button>
          ) : (
            <button type="button" onClick={() => save(true)} disabled={!ready || busy} className={button('quiet', 'mt-1.5 !h-10 w-full text-[13px]')}>
              {t('mfc.saveAndNext')}
            </button>
          )}
        </>
      )}
    >
      <div ref={top}>
        {showDetail && (
          <div className="space-y-4 border-b border-mfc-line px-5 py-4 fin-fade">
            <Labelled group label={t('mfc.date')}>
              <span className="flex items-center gap-1.5">
                {[todayIso(), yesterdayIso()].map((day) => <Chip key={day} on={date === day} onClick={() => setDate(day)}>{friendly(day)}</Chip>)}
                <input
                  type="date"
                  value={date}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                  aria-label={t('mfc.date')}
                  className={`${FIELD} !h-10 flex-1`}
                />
              </span>
            </Labelled>
            <Labelled group label={t('mfc.method')}>
              <span className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((m) => (
                  <Chip key={m} on={method === m} onClick={() => setMethod(m)}><Icon name={METHOD_ICON[m]} size={14} />{t(`method.${m}`)}</Chip>
                ))}
              </span>
            </Labelled>
            <Labelled label={t('mfc.note')}>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t('mfc.notePlaceholder')} className={FIELD} />
            </Labelled>
          </div>
        )}

        <div className="px-4 pb-6 pt-3">
          {pickable.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-mfc-dim">{t('mfc.noCategories')}</p>
          ) : (
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-5" role="group" aria-label={t('mfc.category')}>
              {pickable.map((c) => {
                const on = c.id === categoryId
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryId(on ? null : c.id)}
                    aria-pressed={on}
                    data-category
                    className={`flex flex-col items-center gap-1.5 rounded-[16px] border px-0.5 py-2 transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.96] ${
                      on ? 'border-mfc-lime/50 bg-mfc-lime/[0.09]' : 'border-transparent hover:bg-mfc-inset'
                    }`}
                  >
                    <CategoryIcon category={c} size={42} />
                    <span className={`line-clamp-2 w-full break-words text-center text-[12px] leading-tight max-[379px]:text-[11px] ${on ? 'font-medium text-mfc-lime' : 'text-mfc-soft'}`}>
                      {catLabel(c, lang, '—')}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  )
}
