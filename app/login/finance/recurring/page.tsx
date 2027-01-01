'use client'

import { tone } from '@/lib/admin/theme'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { formatMoney } from '@/lib/finance/money'
import type { FinanceClient, FinanceProject, FinanceRecurring } from '@/lib/finance/types'
import { dueDates, MAX_CATCH_UP } from '@/lib/finance/recurring'
import { ARCHIVES, booksOf } from '@/lib/finance/books'
import { todayStudio } from '@/lib/finance/date'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useUndoDelete } from '@/components/admin/finance/useUndoDelete'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'
import { send, unlockHref } from '@/components/admin/finance/access'
import { Blank, Button, Empty, Icon, Notice, PAGE, PageTitle, Panel, TILE, TILES, Tag, Triangle, cx } from '@/components/admin/ui'
import { RecurringForm } from '@/components/admin/finance/RecurringForm'

export default function RecurringPage() {
  const router = useRouter()
  const { t, locale } = useFinanceLang()
  const undoToast = useUndoDelete()
  const [rows, setRows] = useState<FinanceRecurring[]>([])
  const [projects, setProjects] = useState<FinanceProject[]>([])
  const [clients, setClients] = useState<FinanceClient[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FinanceRecurring | null>(null)
  const [posting, setPosting] = useState<string | null>(null)

  const { state, load } = useLoad<[FinanceRecurring[], FinanceProject[], FinanceClient[]]>([
    '/api/finance/recurring', '/api/finance/projects', '/api/finance/clients',
  ], (series, projs, clis) => {
    setRows(series)
    setProjects(projs)
    setClients(clis)
  })

  const today = todayStudio()
  // The same scheduling maths the server uses, so the screen and the books
  // can never disagree about what is due.
  const dueFor = useMemo(() => {
    const m = new Map<string, { dates: string[]; truncated: boolean }>()
    for (const r of rows) m.set(r.id, dueDates(r, today))
    return m
  }, [rows, today])

  const totalDue = useMemo(
    () => [...dueFor.values()].reduce((n, d) => n + d.dates.length, 0),
    [dueFor],
  )

  const openNew = () => { setEditing(null); setFormOpen(true) }
  const openEdit = (r: FinanceRecurring) => { setEditing(r); setFormOpen(true) }

  const del = async () => {
    if (!editing) return
    const res = await send(`/api/finance/recurring/${editing.id}`, { method: 'DELETE' })
    if (res.status === 401) { router.push(unlockHref()); return }
    if (!res.ok) { toast.error(t('toast.deleteFail')); return }
    await undoToast(res, load)
    setFormOpen(false)
    load()
  }

  const togglePause = async (r: FinanceRecurring) => {
    const res = await send(`/api/finance/recurring/${r.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !r.active }),
    })
    if (res.status === 401) { router.push(unlockHref()); return }
    if (!res.ok) { toast.error(t('rec.saveFail')); return }
    setRows((cur) => cur.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)))
  }

  /** Post the due occurrences of one series into the ledger. */
  const post = async (r: FinanceRecurring) => {
    const dates = dueFor.get(r.id)?.dates ?? []
    if (dates.length === 0) return
    setPosting(r.id)
    try {
      const res = await send(`/api/finance/recurring/${r.id}/post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dates }),
      })
      if (res.status === 401) { router.push(unlockHref()); return }
      // 409 means someone (or a double-click) already booked these. Say so
      // plainly rather than reporting a success that didn't happen.
      if (res.status === 409) { toast(t('rec.alreadyPosted')); await load(); return }
      if (!res.ok) { toast.error(t('rec.recordFail')); return }
      const data = (await res.json()) as { posted: number }
      toast.success(t('rec.recorded', { n: data.posted }))
      await load()
    } finally {
      setPosting(null)
    }
  }

  const projName = useMemo(() => new Map(projects.map((p) => [p.id, p.title])), [projects])
  const cliName = useMemo(() => new Map(clients.map((c) => [c.id, c.company || c.name])), [clients])

  const intervalLabel: Record<string, string> = {
    monthly: t('rec.intervalMonthly'),
    quarterly: t('rec.intervalQuarterly'),
    yearly: t('rec.intervalYearly'),
  }

  if (state === 'failed') return <LoadError page onRetry={load} />

  return (
    <div className={PAGE}>
      <PageTitle
        title={t('rec.title')}
        hint={t('rec.subtitle')}
        action={<Button onClick={openNew}><Icon name="plus" size={15} />{t('rec.add')}</Button>}
      />

      {totalDue > 0 && (
        <Notice icon="bell">
          {t('rec.dueBanner', { n: totalDue })}
          <span className="mt-0.5 block text-[12px] text-adm-dim">{t('rec.dueBannerHint')}</span>
        </Notice>
      )}

      {state === 'loading' ? <Blank className="h-72" /> : rows.length === 0 ? (
        <Panel glow><Empty title={t('rec.empty')} hint={t('rec.emptyHint')} /></Panel>
      ) : (
        <Panel flush className="p-1">
          <div className={TILES}>
            {rows.map((r) => {
              const due = dueFor.get(r.id) ?? { dates: [], truncated: false }
              const ended = !r.nextDate
              return (
                <div key={r.id} className={cx(TILE, 'px-4 py-3', due.dates.length > 0 && 'adm-glow-yellow')}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="flex min-w-0 flex-1 basis-[220px] items-start gap-3">
                      <Triangle up={r.type === 'income'} className="mx-1 mt-1.5" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => openEdit(r)} className="min-w-0 text-left text-[15px] leading-snug text-adm-ink underline-offset-4 [@media(hover:hover)]:hover:underline">{r.title}</button>
                          {!r.active && <Tag>{t('rec.paused')}</Tag>}
                          {ended && <Tag>{t('rec.ended')}</Tag>}
                        </div>
                        <p className="mt-0.5 text-[12px] leading-snug text-adm-dim">
                          {intervalLabel[r.interval]}
                          {!ended && ` · ${t('rec.nextDue', { date: r.nextDate })}`}
                          {r.clientId && ` · ${cliName.get(r.clientId) ?? ''}`}
                          {r.projectId && ` · ${projName.get(r.projectId) ?? ''}`}
                        </p>
                      </div>
                    </div>

                    <p className={`mr-auto shrink-0 text-[16px] tabular-nums max-sm:pl-8 sm:mr-0 ${r.type === 'income' ? 'text-adm-green-ink' : 'text-adm-red-ink'}`}>
                      {r.type === 'income' ? '+' : '−'}{formatMoney(r.amount, r.currency, { locale })}
                    </p>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button look="calm" onClick={() => togglePause(r)}>{r.active ? t('rec.pause') : t('rec.resume')}</Button>
                      {due.dates.length > 0 && (
                        <Button onClick={() => post(r)} disabled={posting === r.id}>
                          {due.dates.length > 1 ? `${t('rec.recordAll')} (${due.dates.length})` : t('rec.record')}
                        </Button>
                      )}
                    </div>
                  </div>

                  {due.dates.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-adm-line pt-3 sm:pl-8">
                      {due.dates.map((d) => (
                        <Tag key={d} className="tabular-nums">
                          {d}
                          <span className="text-adm-red-ink">
                            {d === today
                              ? t('rec.dueToday')
                              : t('rec.overdueBy', { n: Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000) })}
                          </span>
                        </Tag>
                      ))}
                      {due.truncated && <p className="basis-full text-[12px] text-adm-yellow-ink">{t('rec.truncated', { n: MAX_CATCH_UP })}</p>}
                      {/* Overdue since a closed year: recorded there, by its own day. */}
                      {ARCHIVES.map(({ year }) => ({ year: year!, of: due.dates.filter((d) => booksOf(d).year === year) })).map(({ year, of }) => of.length > 0 && (
                        <p key={year} className="basis-full text-[12px] text-adm-yellow-ink">{t('books.dueToArchive', { year, list: of.join(', ') })}</p>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Panel>
      )}

      <RecurringForm
        open={formOpen}
        initial={editing}
        projects={projects}
        clients={clients}
        onClose={() => setFormOpen(false)}
        onSaved={load}
        onDelete={del}
      />
    </div>
  )
}
