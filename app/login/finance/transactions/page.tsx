'use client'

import { tone } from '@/lib/admin/theme'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { formatMoney, txBase, DEFAULT_FINANCE_SETTINGS } from '@/lib/finance/money'
import type { Currency, FinanceClient, FinanceProject, FinanceSettings, FinanceTransaction, TransactionType } from '@/lib/finance/types'
import { asOf, isSealed, transactionDay } from '@/lib/finance/books'
import { inPeriod, resolvePeriod } from '@/lib/finance/period'
import { duplicateIds } from '@/lib/finance/duplicates'
import { payeeKey } from '@/lib/finance/expenseKind'
import { EXPENSE_KINDS } from '@/lib/finance/types'
import {
  Button, Chip, Empty, FIELD, Figure, Icon, IconButton, Notice, PAGE, PageTitle, Panel, SelectField, TABLE, TILE, TILES, Tag, Triangle, button, cx, segment,
} from '@/components/admin/ui'
import { FIN_COLORS } from '@/components/admin/finance/tokens'
import { TransactionForm } from '@/components/admin/finance/TransactionForm'
import { ClassifyExpenses } from '@/components/admin/finance/ClassifyExpenses'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useUndoDelete } from '@/components/admin/finance/useUndoDelete'
import { convertingAt, send, unlockHref, type EffectiveRates } from '@/components/admin/finance/access'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'
import { DownloadLink } from '@/components/admin/finance/DownloadLink'
import { PeriodPicker, periodQuery, type PeriodValue } from '@/components/admin/finance/PeriodPicker'

type Filter = 'all' | TransactionType

/** Half a phone, or as wide as it needs up to a limit: a client's name can be a line long. */
const FILTER = 'min-w-0 sm:max-w-[200px]'

export default function TransactionsPage() {
  const router = useRouter()
  const { t, locale, tMethod, tKind } = useFinanceLang()
  const undoToast = useUndoDelete()
  const books = useBooks()
  const [txns, setTxns] = useState<FinanceTransaction[]>([])
  const [projects, setProjects] = useState<FinanceProject[]>([])
  const [clients, setClients] = useState<FinanceClient[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [period, setPeriod] = useState<PeriodValue>({ preset: 'all', from: '', to: '' })
  const [clientId, setClientId] = useState('')
  const [projectId, setProjectId] = useState('')
  const [query, setQuery] = useState('')
  const [onlyDupes, setOnlyDupes] = useState(false)
  const [kind, setKind] = useState('')
  const [payee, setPayee] = useState('')
  const [settings, setSettings] = useState<FinanceSettings>(DEFAULT_FINANCE_SETTINGS)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FinanceTransaction | null>(null)
  const [classifyOpen, setClassifyOpen] = useState(false)

  const { state, load } = useLoad<[FinanceTransaction[], FinanceProject[], FinanceClient[], EffectiveRates]>([
    books.api('/transactions'), books.api('/projects'), books.api('/clients'), books.api('/settings'),
  ], (rows, projs, clis, rates) => {
    setTxns(rows)
    setProjects(projs)
    setClients(clis)
    setSettings(convertingAt(rates))
  })
  const loading = state === 'loading'
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search)
    if (qs.get('new') && !books.archived) openNew()
    // Arriving from a total on the Spending report: show exactly those rows.
    const k = qs.get('kind'); const pe = qs.get('payee')
    if (k) { setKind(k); setFilter('expense') }
    if (pe) { setPayee(pe); setFilter('expense') }
  }, [books.archived])

  const projName = useMemo(() => new Map(projects.map((p) => [p.id, p.title])), [projects])
  const cliName = useMemo(() => new Map(clients.map((c) => [c.id, c.company || c.name])), [clients])

  const openNew = () => { setEditing(null); setFormOpen(true) }
  const openEdit = (tx: FinanceTransaction) => { setEditing(tx); setFormOpen(true) }
  const sealed = (tx: FinanceTransaction) => isSealed(transactionDay(tx), tx.createdAt)

  const del = async (tx: FinanceTransaction): Promise<boolean> => {
    // Off the screen at once, so that a second click has nothing to hit.
    setTxns((x) => x.filter((r) => r.id !== tx.id))
    const res = await send(`/api/finance/transactions/${tx.id}`, { method: 'DELETE' })
    if (res.status === 401) { router.push(unlockHref()); return false }
    if (res.ok) { await undoToast(res, load); return true }
    toast.error(t('toast.deleteFail'))
    load()
    return false
  }

  // Delete from within the edit modal (used on mobile, where the row has no
  // inline action buttons).
  const delFromForm = async () => {
    if (editing && (await del(editing))) setFormOpen(false)
  }

  const filterLabel: Record<Filter, string> = {
    all: t('txns.filterAll'), income: t('txns.filterIncome'), expense: t('txns.filterExpense'),
  }

  const range = useMemo(
    () => (period.preset === 'custom'
      ? { from: period.from, to: period.to }
      : resolvePeriod(period.preset, asOf(books))),
    [period.preset, period.from, period.to, books],
  )

  // Computed over the WHOLE ledger, not the filtered view: a duplicate's twin
  // may well sit outside the current filter, and a pair that only shows up on
  // some filters would be worse than no flag at all.
  const dupes = useMemo(() => duplicateIds(txns), [txns])

  // Every payee the ledger knows, one entry per person however they were
  // spelled — the same normalisation the reports group on.
  const unsortedCount = useMemo(
    () => txns.filter((tx) => tx.type === 'expense' && !tx.expenseKind).length,
    [txns],
  )

  const payeeOptions = useMemo(() => {
    const seen = new Map<string, string>()
    for (const tx of txns) {
      const name = tx.payee?.trim()
      if (!name) continue
      const k = payeeKey(name)
      if (!seen.has(k)) seen.set(k, name)
    }
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [txns])

  const q = query.trim().toLowerCase()
  const rows = useMemo(() => txns.filter((tx) => {
    if (onlyDupes && !dupes.has(tx.id)) return false
    if (filter !== 'all' && tx.type !== filter) return false
    if ((range.from || range.to) && !inPeriod(tx.date, range)) return false
    if (clientId && tx.clientId !== clientId) return false
    if (projectId && tx.projectId !== projectId) return false
    // Kind and payee describe SPENDING, so both filters imply "expense" —
    // otherwise an income row carrying a stale kind shows up under Payroll.
    // 'unclassified' is a real choice, not the absence of one.
    if (kind && (tx.type !== 'expense' || (kind === 'unclassified' ? !!tx.expenseKind : tx.expenseKind !== kind))) return false
    if (payee && (tx.type !== 'expense' || payeeKey(tx.payee) !== payee)) return false
    if (q) {
      const hay = [
        tx.category, tx.note,
        tx.projectId ? projName.get(tx.projectId) ?? '' : '',
        tx.clientId ? cliName.get(tx.clientId) ?? '' : '',
      ].join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  }), [txns, filter, range, clientId, projectId, q, projName, cliName, onlyDupes, dupes, kind, payee])

  // Totals for exactly what is on screen — an unconvertible amount is left out
  // rather than counted as zero, and flagged below.
  const totals = useMemo(() => {
    let inc = 0, out = 0
    const unconverted = new Set<Currency>()
    for (const tx of rows) {
      const v = txBase(tx, settings).value
      if (v === null) { unconverted.add(tx.currency); continue }
      if (tx.type === 'income') inc += v; else out += v
    }
    return { inc, out, net: inc - out, unconverted: [...unconverted] }
  }, [rows, settings])

  const filtersActive = filter !== 'all' || period.preset !== 'all' || !!clientId || !!projectId || !!q || onlyDupes || !!kind || !!payee
  const clearFilters = () => {
    setFilter('all'); setPeriod({ preset: 'all', from: '', to: '' })
    setClientId(''); setProjectId(''); setQuery(''); setOnlyDupes(false)
    setKind(''); setPayee('')
  }

  const exportQuery = () => {
    const qs = new URLSearchParams(periodQuery(period))
    if (filter !== 'all') qs.set('type', filter)
    if (clientId) qs.set('clientId', clientId)
    if (projectId) qs.set('projectId', projectId)
    if (q) qs.set('q', query.trim())
    if (kind) qs.set('kind', kind)
    if (payee) qs.set('payee', payee)
    return qs.toString()
  }

  if (state === 'failed') return <LoadError page onRetry={load} />

  const money = (v: number) => formatMoney(v, settings.baseCurrency, { locale })

  return (
    <div className={PAGE}>
      <PageTitle
        title={t('txns.title')}
        hint={t('txns.subtitle')}
        action={!books.archived && <Button onClick={openNew}><Icon name="plus" size={15} />{t('txns.record')}</Button>}
      />

      {/* Expenses that have never been given a kind. Offered, not nagged: it
          disappears the moment there is nothing left to sort. */}
      {!books.archived && unsortedCount > 0 && (
        <Notice icon="tag" action={<Button look="calm" onClick={() => setClassifyOpen(true)}>{t('cls.review')}</Button>}>
          {t('cls.banner', { n: unsortedCount })}
          <span className="mt-0.5 block text-[12px] text-adm-dim">{t('cls.bannerHint')}</span>
        </Notice>
      )}

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('txns.colCategory')} className="flex items-center gap-1 rounded-adm bg-adm-panel/70 p-[3px]">
          {(['all', 'income', 'expense'] as Filter[]).map((k) => (
            <button key={k} type="button" onClick={() => setFilter(k)} aria-pressed={filter === k} className={segment(filter === k, 'px-3.5 capitalize')}>
              {filterLabel[k]}
            </button>
          ))}
        </div>
        <PeriodPicker value={period} onChange={setPeriod} books={books} />
      </div>

      <Panel flush className="p-1">
        <div className="grid grid-cols-2 items-center gap-1.5 p-2 sm:flex sm:flex-wrap">
          <span className="relative col-span-2 block sm:min-w-[240px] sm:flex-1">
            <Icon name="magnifying-glass" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-adm-dim" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('txns.search')}
              aria-label={t('txns.search')}
              className={cx(FIELD, 'pl-10')}
            />
          </span>
          <SelectField value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label={t('txns.filterClient')} className={FILTER}>
            <option value="">{t('txns.filterClient')}</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company || c.name}</option>)}
          </SelectField>
          <SelectField value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label={t('txns.filterProject')} className={FILTER}>
            <option value="">{t('txns.filterProject')}</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </SelectField>
          {/* Expense-only axes. Hidden while looking at income, where they
              would filter everything away and read as a broken screen. */}
          {filter !== 'income' && (
            <SelectField value={kind} onChange={(e) => setKind(e.target.value)} aria-label={t('exp.filterKind')} className={FILTER}>
              <option value="">{t('exp.filterKind')}</option>
              {EXPENSE_KINDS.map((k) => <option key={k} value={k}>{tKind(k)}</option>)}
              <option value="unclassified">{t('exp.unclassified')}</option>
            </SelectField>
          )}
          {filter !== 'income' && payeeOptions.length > 0 && (
            <SelectField value={payee} onChange={(e) => setPayee(e.target.value)} aria-label={t('exp.filterPayee')} className={FILTER}>
              <option value="">{t('exp.filterPayee')}</option>
              {payeeOptions.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
            </SelectField>
          )}

          {/* Only offered when there is something to find — a chip that always
              says zero is noise. */}
          {dupes.size > 0 && (
            <Chip on={onlyDupes} onClick={() => setOnlyDupes((v) => !v)} title={t('dup.hint')} className="sm:!h-11">
              {t('dup.found', { n: dupes.size })}
            </Chip>
          )}
          {filtersActive && <Button look="quiet" onClick={clearFilters} className="sm:!h-11"><Icon name="x" size={14} />{t('txns.clearFilters')}</Button>}
          <DownloadLink href={books.api(`/export?${exportQuery()}`)} className={button('calm', 'col-span-2 sm:ml-auto sm:!h-11')}>
            <Icon name="download-simple" size={15} />{t('txns.export')}
          </DownloadLink>
        </div>

        {/* Totals for the current view — the number that actually answers
            "how much did this client pay us in Q2". */}
        {!loading && rows.length > 0 && (
          <div className={`${TILES} mb-[3px] sm:grid-cols-3`}>
            {([[t('txns.sumIn'), totals.inc, FIN_COLORS.income], [t('txns.sumOut'), totals.out, FIN_COLORS.expense], [t('txns.sumNet'), totals.net, FIN_COLORS.net]] as const).map(([name, v, color]) => (
              <div key={name} className={`${TILE} flex items-baseline justify-between gap-3 px-4 py-3 sm:block`}>
                <p className="flex items-center gap-2 text-[13px] text-adm-soft sm:mb-1.5">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: color }} />{name}
                </p>
                <p className="leading-tight text-adm-ink"><Figure text={money(v)} className="text-[20px] !tracking-[-0.03em] sm:text-[24px]" unit="text-[13px]" /></p>
              </div>
            ))}
          </div>
        )}

        <div className={`${TILE} overflow-hidden`}>
          {loading ? (
            <div className="space-y-2 p-4">{[...Array(6)].map((_, i) => <div key={i} className="h-11 rounded-adm-sm bg-adm-ink/[0.06] motion-safe:animate-pulse" />)}</div>
          ) : rows.length === 0 ? (
            <Empty title={filtersActive ? t('txns.emptyFiltered', { f: filterLabel[filter] }) : t('txns.emptyAll')}>
              {!books.archived && <Button look="calm" onClick={openNew}>{t('txns.recordFirst')}</Button>}
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className={`${TABLE} sm:text-[14px] [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4`}>
                <thead>
                  <tr>
                    <th className="hidden pr-3 sm:table-cell">{t('txns.colDate')}</th>
                    <th className="pr-3 max-sm:pl-4">{t('txns.colCategory')}</th>
                    <th className="hidden pr-3 md:table-cell">{t('txns.colProject')}</th>
                    <th className="hidden pr-3 lg:table-cell">{t('txns.colClient')}</th>
                    <th className="hidden pr-3 sm:table-cell">{t('txns.colMethod')}</th>
                    <th className="text-right max-sm:pr-4">{t('txns.colAmount')}</th>
                    <th className="hidden sm:table-cell" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((tx) => (
                    <tr key={tx.id} onClick={sealed(tx) ? undefined : () => openEdit(tx)} className={cx('group transition-colors duration-150 hover:bg-adm-ink/[0.04]', !sealed(tx) && 'cursor-pointer')}>
                      <td className="hidden py-3 pr-3 tabular-nums text-adm-soft sm:table-cell">{tx.date}</td>
                      <td className="w-full max-w-0 py-3 pr-3 max-sm:pl-4 sm:w-auto sm:max-w-[260px]">
                        <div className="flex items-center gap-3">
                          {/* Up for money in, down for money out — matches the
                              sign and colour on the amount, and the dashboard. */}
                          <Triangle up={tx.type === 'income'} />
                          <div className="min-w-0">
                            <p className="truncate text-[14px] text-adm-ink">
                              {tx.category || (tx.type === 'income' ? t('txn.payment') : t('txn.expense'))}
                            </p>
                            {/* Date moves under the category on mobile (its own column is hidden). */}
                            <p className="text-[12px] tabular-nums text-adm-dim sm:hidden">{tx.date}</p>
                            {/* A flag, never a verdict: an identical payment days
                                apart can be perfectly real. */}
                            {dupes.has(tx.id) && <Tag color={tone('yellow')} className="mt-1">{t('dup.badge')}</Tag>}
                          </div>
                        </div>
                      </td>
                      <td className="hidden max-w-[200px] truncate py-3 pr-3 text-adm-soft md:table-cell">{(tx.projectId && projName.get(tx.projectId)) || tx.otherProject || '—'}</td>
                      <td className="hidden max-w-[180px] truncate py-3 pr-3 text-adm-soft lg:table-cell">{tx.clientId ? cliName.get(tx.clientId) ?? '—' : '—'}</td>
                      <td className="hidden py-3 pr-3 text-adm-dim sm:table-cell">{tMethod(tx.method)}</td>
                      <td className={`py-3 text-right tabular-nums max-sm:pr-4 ${tx.type === 'income' ? 'text-adm-green-ink' : 'text-adm-red-ink'}`}>
                        {tx.type === 'income' ? '+' : '−'}{formatMoney(tx.amount, tx.currency, { locale })}
                      </td>
                      <td className="hidden py-1 text-right sm:table-cell">
                        {!sealed(tx) && (
                          <span className="inline-flex transition-opacity duration-150 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:focus-within:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
                            <IconButton icon="note-pencil" label={t('common.edit')} onClick={(e) => { e.stopPropagation(); openEdit(tx) }} />
                            <IconButton icon="trash" label={t('common.delete')} onClick={(e) => { e.stopPropagation(); del(tx) }} className="hover:!text-adm-red-ink" />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {!loading && rows.length > 0 && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-3 text-[12px] text-adm-dim sm:px-4">
            <span>{t('txns.showing', { n: rows.length, total: txns.length })}</span>
            {totals.unconverted.length > 0 && <span className="text-adm-yellow-ink">{t('projs.unconverted', { list: totals.unconverted.join(', ') })}</span>}
          </p>
        )}
      </Panel>

      <ClassifyExpenses
        open={classifyOpen}
        onClose={() => setClassifyOpen(false)}
        onDone={load}
      />

      <TransactionForm
        open={formOpen}
        initial={editing}
        projects={projects}
        clients={clients}
        payees={payeeOptions.map(([, name]) => name)}
        onClose={() => setFormOpen(false)}
        onSaved={load}
        onDelete={delFromForm}
      />
    </div>
  )
}
