'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { useEffect, useState, useCallback, useRef } from 'react'
import { Reorder, useDragControls } from 'framer-motion'
import type { Partner } from '@/lib/partners'
import toast from 'react-hot-toast'
import { compressImage } from '@/lib/compressImage'
import { Button, FIELD, Handle, Icon, IconButton, LIFTED, Labelled, PAGE, PRESS, PageTitle, Panel, PanelHead, TILE, cx } from '@/components/admin/ui'

const EMPTY: Omit<Partner, 'id' | 'order'> = { name: '', logo: '', url: '' }

export default function AdminPartnersPage() {
  const say = useSay()
  const speak = useSpeak()
  const [partners, setPartners] = useState<Partner[]>([])
  const [loading,  setLoading]  = useState(true)
  const [form,     setForm]     = useState(EMPTY)
  const [editing,  setEditing]  = useState<string | null>(null)
  const [saving,   setSaving]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [savingOrder, setSavingOrder] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res  = await fetch('/api/partners', { cache: 'no-store' })
      const data = await res.json() as Partner[]
      setPartners(data)
    } catch {
      toast.error(speak('Could not load the partners', 'Не удалось загрузить партнёров'))
    } finally {
      setLoading(false)
    }
  }, [speak])

  useEffect(() => { load() }, [load])

  const persistOrder = useCallback(async (ordered: Partner[]) => {
    setSavingOrder(true)
    try {
      const res = await fetch('/api/partners/reorder', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ordered.map((p) => p.id) }),
      })
      if (!res.ok) throw new Error()
    } catch {
      toast.error(speak('Could not change the order: loading the list again', 'Не удалось изменить порядок: загружаю список заново'))
      load()
    } finally {
      setSavingOrder(false)
    }
  }, [load, speak])

  const handleReorder = (next: Partner[]) => {
    setPartners(next)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => persistOrder(next), 400)
  }

  const uploadLogo = async (original: File) => {
    setUploading(true)
    try {
      const file = await compressImage(original)
      const fd = new FormData()
      fd.append('file', file)
      fd.append('folder', 'partners')
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      if (!res.ok) throw new Error(say('Upload failed', 'Не удалось загрузить'))
      const { url } = await res.json() as { url: string }
      setForm((p) => ({ ...p, logo: url }))
      toast.success(say('The logo is uploaded', 'Лого загружено'))
    } catch {
      toast.error(say('Could not upload', 'Не удалось загрузить'))
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Drop any debounced reorder still queued — the create/update below
    // changes the list, and load() will pull the authoritative order.
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null }
    setSaving(true)
    try {
      const payload = { ...form, order: editing
        ? partners.find((p) => p.id === editing)?.order ?? partners.length
        : partners.length }
      if (editing) {
        const res = await fetch(`/api/partners/${editing}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error()
        toast.success(say('Partner updated', 'Партнёр изменён'))
      } else {
        const res = await fetch('/api/partners', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error()
        toast.success(say('Partner added', 'Партнёр добавлен'))
      }
      setForm(EMPTY)
      setEditing(null)
      await load()
    } catch {
      toast.error(say('Save failed', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (partner: Partner) => {
    setEditing(partner.id)
    setForm({ name: partner.name, logo: partner.logo, url: partner.url ?? '' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(say(`Remove “${name}” from the partners?`, `Убрать «${name}» из партнёров?`))) return
    // Cancel any queued reorder so it can't re-apply a stale list.
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null }
    const prev = partners
    setPartners((p) => p.filter((x) => x.id !== id))
    try {
      const res = await fetch(`/api/partners/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      toast.success(say('Partner removed', 'Партнёр убран'))
    } catch {
      setPartners(prev)
      toast.error(say('Delete failed', 'Не удалось удалить'))
    }
  }

  return (
    <div className={PAGE}>
      <PageTitle title={say('Partners and clients', 'Партнёры и клиенты')} hint={<>{say('Logos shown on the homepage', 'Логотипы на главной странице')}{savingOrder && <span className="text-adm-yellow-ink"> {say('· saving order…', '· сохраняю порядок…')}</span>}</>} />

      <div className="grid grid-cols-1 items-start gap-2 lg:grid-cols-[380px_minmax(0,1fr)]">
        <Panel>
          <PanelHead className="mb-5" title={editing ? say('Edit partner', 'Изменить партнёра') : say('Add partner', 'Добавить партнёра')} />
          <form onSubmit={handleSubmit} className="space-y-4">
            <Labelled label={say('Logo', 'Логотип')} group>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) uploadLogo(file)
                  e.target.value = ''
                }}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label={say('Upload logo', 'Загрузить логотип')}
                  title={say('Click to upload logo', 'Нажмите, чтобы загрузить логотип')}
                  className={`flex h-[72px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-adm-sm bg-adm-card text-adm-dim hover:bg-adm-pill ${PRESS}`}
                >
                  {uploading ? (
                    <span className="h-4 w-4 animate-spin rounded-full border border-adm-ink/30 border-t-transparent" />
                  ) : form.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.logo} alt={say('logo', 'логотип')} className="max-h-12 max-w-[86px] object-contain" />
                  ) : <Icon name="image" size={22} />}
                </button>
                <div className="flex min-w-0 flex-1 flex-col items-stretch gap-1">
                  <Button look="calm" onClick={() => fileRef.current?.click()} disabled={uploading}>{uploading ? say('Uploading…', 'Загрузка…') : say('Upload the logo', 'Загрузить лого')}</Button>
                  {form.logo && <Button look="quiet" onClick={() => setForm((p) => ({ ...p, logo: '' }))} className="text-[13px]">{say('Remove the logo', 'Удалить лого')}</Button>}
                </div>
              </div>
            </Labelled>

            <Labelled label={say('Company name *', 'Название компании *')}>
              <input required placeholder={say('e.g. Uzum Market', 'Например, Uzum Market')} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={FIELD} />
            </Labelled>
            <Labelled label={say('Website URL', 'Сайт')}>
              <input type="url" placeholder="https://company.uz" value={form.url} onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))} className={FIELD} />
            </Labelled>

            <div className="flex gap-2 pt-1">
              <Button type="submit" disabled={saving} className="flex-1">{saving ? say('Saving…', 'Сохраняю…') : editing ? say('Save', 'Сохранить') : say('Add partner', 'Добавить партнёра')}</Button>
              {editing && <Button look="calm" onClick={() => { setEditing(null); setForm(EMPTY) }}>{say('Cancel', 'Отмена')}</Button>}
            </div>
          </form>
        </Panel>

        <Panel flush className="p-1">
          <PanelHead
            className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4"
            title={say('All partners', 'Все партнёры')}
            hint={say('Drag a row by its dots. The homepage keeps the same order.', 'Перетащите строку за точки. На главной будет тот же порядок.')}
            action={<span className="text-[13px] tabular-nums text-adm-dim">{partners.length} {say('total', 'всего')}</span>}
          />
          {loading ? (
            <div className="space-y-[3px]">{[...Array(4)].map((_, i) => <div key={i} className="h-[64px] animate-pulse rounded-adm bg-adm-card" />)}</div>
          ) : partners.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-[14px] text-adm-ink">{say('No partners yet', 'Партнёров пока нет')}</p>
              <p className="mt-1 text-[13px] text-adm-dim">{say('Add your first client or partner using the form.', 'Добавьте первого клиента или партнёра через форму.')}</p>
            </div>
          ) : (
            <Reorder.Group axis="y" values={partners} onReorder={handleReorder} as="div" className="space-y-[3px]">
              {partners.map((partner, i) => (
                <PartnerRow
                  key={partner.id}
                  partner={partner}
                  index={i}
                  editing={editing === partner.id}
                  onEdit={() => handleEdit(partner)}
                  onDelete={() => handleDelete(partner.id, partner.name)}
                />
              ))}
            </Reorder.Group>
          )}
        </Panel>
      </div>
    </div>
  )
}

function PartnerRow({
  partner, index, editing, onEdit, onDelete,
}: {
  partner:  Partner
  index:    number
  editing:  boolean
  onEdit:   () => void
  onDelete: () => void
}) {
  const say = useSay()
  const controls = useDragControls()

  return (
    <Reorder.Item
      value={partner}
      dragListener={false}
      dragControls={controls}
      as="div"
      whileDrag={{ ...LIFTED, borderRadius: 16 }}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
      className="rounded-adm"
    >
      <div className={cx(TILE, 'flex min-h-[64px] items-center gap-3 py-2 pl-2 pr-2 sm:pr-3', editing && '!bg-adm-pill shadow-adm')}>
        <Handle onPointerDown={(e) => controls.start(e)} aria-label={say(`Drag ${partner.name} to reorder`, `Перетащить: ${partner.name}`)} />
        <span className="w-5 shrink-0 text-center text-[12px] tabular-nums text-adm-dim max-sm:hidden">{index + 1}</span>
        <span className="flex h-11 w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-adm-sm bg-adm-ink/[0.06]">
          {partner.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={partner.logo} alt={partner.name} className="max-h-8 max-w-[56px] object-contain" />
          ) : <span className="text-[16px] text-adm-soft" aria-hidden="true">{partner.name.charAt(0).toUpperCase()}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] text-adm-ink">{partner.name}</span>
          {partner.url && <a href={partner.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[12px] text-adm-dim transition-colors duration-150 hover:text-adm-ink">{partner.url}</a>}
        </span>
        <span className="flex">
          <IconButton icon="note-pencil" label={say(`Edit ${partner.name}`, `Изменить: ${partner.name}`)} hint={say('Edit', 'Изменить')} onClick={onEdit} />
          <IconButton icon="trash" label={say(`Remove ${partner.name}`, `Убрать: ${partner.name}`)} hint={say('Remove', 'Убрать')} onClick={onDelete} />
        </span>
      </div>
    </Reorder.Item>
  )
}
