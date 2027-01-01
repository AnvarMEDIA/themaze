'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import type { FinanceClient } from '@/lib/finance/types'
import { Blank, Button, Empty, Icon, IconButton, PAGE, PageTitle, Panel, TILE, TILES, Tag, button } from '@/components/admin/ui'
import { ClientForm } from '@/components/admin/finance/ClientForm'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useUndoDelete } from '@/components/admin/finance/useUndoDelete'
import { send, unlockHref } from '@/components/admin/finance/access'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'

export default function ClientsPage() {
  const router = useRouter()
  const { t } = useFinanceLang()
  const undoToast = useUndoDelete()
  const books = useBooks()
  const [clients, setClients] = useState<FinanceClient[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FinanceClient | null>(null)

  const { state, load } = useLoad<[FinanceClient[]]>([books.api('/clients')], setClients)
  const loading = state === 'loading'
  useEffect(() => { if (new URLSearchParams(window.location.search).get('new') && !books.archived) openNew() }, [books.archived])

  const openNew = () => { setEditing(null); setFormOpen(true) }
  const openEdit = (c: FinanceClient) => { setEditing(c); setFormOpen(true) }

  const del = async (c: FinanceClient) => {
    if (!window.confirm(t('clients.confirmDelete', { name: c.company || c.name }))) return
    const res = await send(`/api/finance/clients/${c.id}`, { method: 'DELETE' })
    if (res.status === 401) { router.push(unlockHref()); return }
    if (res.ok) { setClients((x) => x.filter((r) => r.id !== c.id)); await undoToast(res, load) }
    else if (res.status === 409) toast.error(t('clients.inArchive', { year: (await res.json()).year }), { duration: 8000 })
    else toast.error(t('toast.deleteFail'))
  }

  if (state === 'failed') return <LoadError page onRetry={load} />

  return (
    <div className={PAGE}>
      <PageTitle
        title={t('clients.title')}
        hint={loading ? '…' : t('clients.inBook', { n: clients.length })}
        action={!books.archived && <Button onClick={openNew}><Icon name="plus" size={15} />{t('clients.add')}</Button>}
      />

      {loading ? <Blank className="h-72" /> : clients.length === 0 ? (
        <Panel glow>
          <Empty title={t('clients.emptyTitle')} hint={!books.archived && t('clients.emptyBody')}>
            {!books.archived && <Button onClick={openNew}>{t('clients.addFirst')}</Button>}
          </Empty>
        </Panel>
      ) : (
        <Panel flush className="p-1">
          <div className={`${TILES} md:grid-cols-2 xl:grid-cols-3`}>
            {clients.map((c) => (
              <div key={c.id} className={`${TILE} group flex flex-col p-4`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {/* The name is the way in: a client's money lives on their
                        own page, not in this contact card. */}
                    <Link href={books.href(`/clients/${c.id}`)} className="block truncate text-[16px] text-adm-ink">{c.company || c.name}</Link>
                    {c.company && c.name && <p className="truncate text-[12px] text-adm-dim">{c.name}</p>}
                  </div>
                  {c.status === 'archived' && <Tag>{t('clients.archived')}</Tag>}
                </div>
                <div className="mb-4 mt-3 space-y-1.5 text-[13px] text-adm-soft">
                  {c.email && <p className="flex min-w-0 items-center gap-2"><Icon name="envelope-simple" size={14} className="text-adm-dim" /><span className="truncate">{c.email}</span></p>}
                  {c.phone && <p className="flex items-center gap-2"><Icon name="phone" size={14} className="text-adm-dim" />{c.phone}</p>}
                  {c.notes && <p className="line-clamp-2 text-[12px] leading-snug text-adm-dim">{c.notes}</p>}
                </div>
                <div className="mt-auto flex items-center justify-between">
                  {/* "Open" stays visible: on a touch screen there is no hover to
                      reveal it, and it is the card's primary action. */}
                  <Link href={books.href(`/clients/${c.id}`)} className={button('calm', 'text-[13px]')}>{t('cd.open')}<Icon name="arrow-up-right" size={13} /></Link>
                  {!books.archived && (
                    <span className="-mr-2 flex transition-opacity duration-150 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:focus-within:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
                      <IconButton icon="note-pencil" label={t('common.edit')} onClick={() => openEdit(c)} />
                      <IconButton icon="trash" label={t('common.delete')} onClick={() => del(c)} className="hover:!text-adm-red-ink" />
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <ClientForm open={formOpen} initial={editing} onClose={() => setFormOpen(false)} onSaved={load} />
    </div>
  )
}
