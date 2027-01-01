'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { isSealed, projectDay } from '@/lib/finance/books'
import { formatMoney, DEFAULT_FINANCE_SETTINGS } from '@/lib/finance/money'
import { projectRollup, type ProjectRollup } from '@/lib/finance/rollup'
import type { FinanceClient, FinanceProject, FinanceSettings, FinanceTransaction } from '@/lib/finance/types'
import { Blank, Button, Empty, Icon, IconButton, PAGE, PageTitle, Panel, TILE, TILES, Tag, fillOf } from '@/components/admin/ui'
import { ProjectForm } from '@/components/admin/finance/ProjectForm'
import { FIN_COLORS } from '@/components/admin/finance/tokens'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useUndoDelete } from '@/components/admin/finance/useUndoDelete'
import { convertingAt, send, unlockHref, type EffectiveRates } from '@/components/admin/finance/access'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'

export default function ProjectsPage() {
  const router = useRouter()
  const { t, locale, tStatus } = useFinanceLang()
  const undoToast = useUndoDelete()
  const books = useBooks()
  const [projects, setProjects] = useState<FinanceProject[]>([])
  const [clients, setClients] = useState<FinanceClient[]>([])
  const [txns, setTxns] = useState<FinanceTransaction[]>([])
  const [settings, setSettings] = useState<FinanceSettings>(DEFAULT_FINANCE_SETTINGS)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FinanceProject | null>(null)

  const { state, load } = useLoad<[FinanceProject[], FinanceClient[], FinanceTransaction[], EffectiveRates]>([
    books.api('/projects'), books.api('/clients'), books.api('/transactions'), books.api('/settings'),
  ], (projs, clis, rows, rates) => {
    setProjects(projs)
    setClients(clis)
    setTxns(rows)
    setSettings(convertingAt(rates))
  })
  useEffect(() => { if (new URLSearchParams(window.location.search).get('new') && !books.archived) openNew() }, [books.archived])

  const cliName = useMemo(() => new Map(clients.map((c) => [c.id, c.company || c.name])), [clients])

  // One rollup per project — payments in other currencies are converted,
  // not skipped, so "Received" here matches the dashboard's receivables.
  const rollups = useMemo(() => {
    const m = new Map<string, ProjectRollup>()
    for (const p of projects) m.set(p.id, projectRollup(p, txns, settings))
    return m
  }, [projects, txns, settings])

  const openNew = () => { setEditing(null); setFormOpen(true) }
  const openEdit = (p: FinanceProject) => { setEditing(p); setFormOpen(true) }

  const del = async (p: FinanceProject) => {
    if (!window.confirm(t('projs.confirmDelete', { name: p.title }))) return
    const res = await send(`/api/finance/projects/${p.id}`, { method: 'DELETE' })
    if (res.status === 401) { router.push(unlockHref()); return }
    if (res.ok) { setProjects((x) => x.filter((r) => r.id !== p.id)); await undoToast(res, load) }
    else toast.error(t('toast.deleteFail'))
  }

  if (state === 'failed') return <LoadError page onRetry={load} />

  return (
    <div className={PAGE}>
      <PageTitle
        title={t('projs.title')}
        hint={t('projs.subtitle')}
        action={!books.archived && <Button onClick={openNew}><Icon name="plus" size={15} />{t('projs.add')}</Button>}
      />

      {state === 'loading' ? <Blank className="h-[420px]" /> : projects.length === 0 ? (
        <Panel glow>
          <Empty title={t('projs.emptyTitle')} hint={!books.archived && t('projs.emptyBody')}>
            {!books.archived && <Button onClick={openNew}>{t('projs.addFirst')}</Button>}
          </Empty>
        </Panel>
      ) : (
        <Panel flush className="p-1">
          <div className={TILES}>
            {projects.map((p) => {
              const roll = rollups.get(p.id)
              const paid = roll?.received ?? 0
              const prepay = roll?.prepayment ?? null
              const unconverted = roll?.unconverted ?? []
              const part = p.amount > 0 ? Math.min(1, paid / p.amount) : 0
              // `owed`, not `outstanding`: a cancelled project is not a debt.
              const outstanding = roll?.owed ?? (p.status === 'active' || p.status === 'completed' ? p.amount : 0)
              const color = FIN_COLORS.status[p.status]
              return (
                <div key={p.id} className={`${TILE} group relative overflow-hidden`}>
                  {/* How much of it has been paid, as the tint the row is filled with. */}
                  {part > 0 && <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-adm" style={{ width: `${Math.max(part * 100, 2)}%`, background: fillOf(color) }} />}
                  <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5">
                    <div className="min-w-0 flex-1 basis-[260px]">
                      <h3 className="text-[16px] leading-snug text-adm-ink">{p.title}</h3>
                      <p className="mt-0.5 text-[12px] leading-snug text-adm-soft">
                        {p.clientId ? cliName.get(p.clientId) ?? t('projs.unknownClient') : t('projs.noClient')}
                        {p.startDate && ` · ${p.startDate}${p.endDate ? ` – ${p.endDate}` : ''}`}
                      </p>
                    </div>

                    {p.amount > 0 && (
                      <dl className="grid w-full grid-cols-3 gap-x-4 text-[13px] tabular-nums sm:w-auto sm:grid-cols-[repeat(3,minmax(120px,auto))]">
                        <Fact name={t('projs.prepaid')}>
                          {prepay ? formatMoney(prepay.amount, prepay.currency, { locale }) : '—'}
                          {prepay && <span className="block text-[12px] text-adm-soft">{prepay.date}</span>}
                        </Fact>
                        <Fact name={t('projs.received')}>{formatMoney(paid, p.currency, { locale })}</Fact>
                        <Fact name={t('projs.outstanding')}>
                          {/* Nothing owed is not the same as paid: a lead and a
                              cancelled job owe nothing because nothing was agreed. */}
                          {outstanding > 0 ? formatMoney(outstanding, p.currency, { locale })
                            : t(paid > 0 && paid >= p.amount ? 'projs.paidInFull' : p.status === 'lead' ? 'projs.notAgreed' : 'projs.nothingOwed')}
                        </Fact>
                      </dl>
                    )}

                    <div className="flex w-full items-center justify-between gap-3 sm:w-[190px] sm:flex-col sm:items-end sm:gap-1.5">
                      <p className="text-[16px] tabular-nums text-adm-ink">{formatMoney(p.amount, p.currency, { locale })}</p>
                      <Tag color={color} className="bg-adm-pill/70">{tStatus(p.status)}</Tag>
                    </div>

                    {!isSealed(projectDay(p), p.createdAt) && (
                      <div className="-mx-2 -my-1 flex transition-opacity duration-150 max-sm:w-full max-sm:justify-end [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:focus-within:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
                        <IconButton icon="note-pencil" label={t('common.edit')} onClick={() => openEdit(p)} />
                        <IconButton icon="trash" label={t('common.delete')} onClick={() => del(p)} className="hover:!text-adm-red-ink" />
                      </div>
                    )}

                    {unconverted.length > 0 && (
                      <p className="basis-full text-[12px] text-adm-yellow-ink">{t('projs.unconverted', { list: unconverted.join(', ') })}</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
      )}

      <ProjectForm open={formOpen} initial={editing} clients={clients} onClose={() => setFormOpen(false)} onSaved={load} />
    </div>
  )
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-adm-soft">{name}</dt>
      <dd className="leading-snug text-adm-ink">{children}</dd>
    </div>
  )
}
