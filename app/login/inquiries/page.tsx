'use client'

import { useAdminLang, useSpeak } from '@/components/admin/lang'
import { word, type AdminLang } from '@/lib/admin/lang'
import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import type { Inquiry } from '@/lib/inquiries'
import { formatSiteTime } from '@/lib/siteTime'
import { Inbox, InboxFilter, InboxNone, InboxRow, InboxSearch, InboxWait, Said } from '@/components/admin/inbox'
import { Button, Icon, TILES, button } from '@/components/admin/ui'

type FilterKey = 'all' | 'unread' | 'read'

// On the studio's clock, wherever the admin is opened (lib/siteTime).
function fmt(iso: string, lang: AdminLang) {
  return formatSiteTime(iso, lang === 'ru' ? 'ru-RU' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function InquiriesPage() {
  const { lang, say } = useAdminLang()
  const speak = useSpeak()
  const [items,    setItems]    = useState<Inquiry[]>([])
  const [loading,  setLoading]  = useState(true)
  const [selected, setSelected] = useState<Inquiry | null>(null)
  const [filter,   setFilter]   = useState<FilterKey>('all')
  const [query,    setQuery]    = useState('')
  const [picked,   setPicked]   = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/inquiries', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      setItems(await res.json())
    } catch {
      toast.error(speak('Could not load the inquiries', 'Не удалось загрузить заявки'))
    } finally {
      setLoading(false)
    }
  }, [speak])

  useEffect(() => { load() }, [load])

  const open = async (item: Inquiry) => {
    setSelected(item)
    if (!item.read) {
      await fetch('/api/inquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      })
      setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, read: true } : i))
    }
  }

  const remove = async (id: string) => {
    if (!confirm(say('Delete this inquiry?', 'Удалить эту заявку?'))) return
    await fetch(`/api/inquiries?id=${id}`, { method: 'DELETE' })
    setItems((prev) => prev.filter((i) => i.id !== id))
    setPicked((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    if (selected?.id === id) setSelected(null)
    toast.success(say('Deleted', 'Удалено'))
  }

  const bulkDelete = async () => {
    if (picked.size === 0) return
    if (!confirm(say(`Delete the chosen inquiries (${picked.size})? This cannot be undone.`, `Удалить заявки (${picked.size})? Это нельзя отменить.`))) return
    const ids = Array.from(picked)
    try {
      const res = await fetch('/api/inquiries', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      if (!res.ok) throw new Error()
      setItems((prev) => prev.filter((i) => !picked.has(i.id)))
      if (selected && picked.has(selected.id)) setSelected(null)
      setPicked(new Set())
      toast.success(say(`Inquiries deleted: ${ids.length}`, `Удалено заявок: ${ids.length}`))
    } catch {
      toast.error(say('Could not delete the inquiries', 'Не удалось удалить заявки'))
    }
  }

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => items.filter((i) => {
    if (filter === 'read'   && !i.read) return false
    if (filter === 'unread' &&  i.read) return false
    if (!q) return true
    return (
      i.name.toLowerCase().includes(q) ||
      i.email.toLowerCase().includes(q) ||
      i.message.toLowerCase().includes(q) ||
      (i.company ?? '').toLowerCase().includes(q) ||
      i.service.toLowerCase().includes(q)
    )
  }), [items, filter, q])

  const unread = items.filter((i) => !i.read).length
  const allSelectedHere = filtered.length > 0 && filtered.every((i) => picked.has(i.id))

  const toggleSelect = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const toggleSelectAllVisible = () =>
    setPicked((prev) => {
      const next = new Set(prev)
      if (allSelectedHere) filtered.forEach((i) => next.delete(i.id))
      else filtered.forEach((i) => next.add(i.id))
      return next
    })

  return (
    <Inbox
      reading={Boolean(selected)}
      onBack={() => setSelected(null)}
      back={say('All inquiries', 'Все заявки')}
      list={
        <>
          <div className="shrink-0 space-y-2 p-3 sm:p-4">
            <div className="flex min-h-[32px] items-center justify-between gap-3">
              <h1 className="text-[26px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{say('Inquiries', 'Заявки')}</h1>
              {unread > 0 && <span className="text-[13px] text-adm-red-ink">{unread} {word(lang, unread, ['new', 'new'], ['новая', 'новых', 'новых'])}</span>}
            </div>
            <InboxSearch value={query} onChange={setQuery} label={say('Search inquiries', 'Поиск по заявкам')} placeholder={say('Name, email, message', 'Имя, email, сообщение')} />
            <InboxFilter
              value={filter}
              onChange={setFilter}
              options={[{ id: 'all', name: say('All', 'Все'), count: items.length }, { id: 'unread', name: say('Unread', 'Новые'), count: unread }, { id: 'read', name: say('Read', 'Прочитанные'), count: items.length - unread }]}
            />
            {filtered.length > 0 && (
              <div className="flex min-h-[40px] items-center justify-between gap-3 pl-4">
                <label className="flex cursor-pointer select-none items-center gap-3 text-[13px] text-adm-soft">
                  <input type="checkbox" checked={allSelectedHere} onChange={toggleSelectAllVisible} className="h-4 w-4 accent-adm-ink" />
                  {picked.size > 0 ? say(`${picked.size} selected`, `Выбрано: ${picked.size}`) : say('Select visible', 'Выбрать все')}
                </label>
                {picked.size > 0 && (
                  <span className="flex">
                    <Button look="quiet" onClick={() => setPicked(new Set())} className="!px-3 text-[13px]">{say('Clear', 'Снять выбор')}</Button>
                    <Button look="danger" onClick={bulkDelete} className="!px-3 text-[13px]">{say('Delete', 'Удалить')} {picked.size}</Button>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-1 pt-0">
            {loading ? <InboxWait /> : filtered.length === 0 ? (
              items.length === 0
                ? <InboxNone icon="envelope-simple" title={say('No inquiries yet', 'Заявок пока нет')} hint={say('Messages from the form on the site will appear here.', 'Здесь появятся сообщения из формы на сайте.')} />
                : <InboxNone icon="magnifying-glass" title={say('Nothing matches your filters', 'Под фильтры ничего не подходит')} />
            ) : (
              <ul className="space-y-[3px]">
                {filtered.map((item) => (
                  <li key={item.id} className="relative flex items-stretch [&>button]:pl-12">
                    <input
                      type="checkbox"
                      checked={picked.has(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      aria-label={say(`Select inquiry from ${item.name}`, `Выбрать заявку: ${item.name}`)}
                      className="absolute left-4 top-[17px] z-10 h-4 w-4 accent-adm-ink"
                    />
                    <InboxRow
                      name={item.name}
                      text={item.service || item.message}
                      when={fmt(item.createdAt, lang)}
                      unread={!item.read}
                      on={selected?.id === item.id}
                      onOpen={() => open(item)}
                      // A failed alert is shown: this one reached us, but nobody was told.
                      mark={item.notifyError && (
                        <span className="inline-flex items-center gap-1 text-adm-yellow-ink" title={say(`Telegram alert failed: ${item.notifyError}`, `Не пришло в Telegram: ${item.notifyError}`)}>
                          <Icon name="warning" size={12} />{say('not sent to Telegram', 'не пришло в Telegram')}
                        </span>
                      )}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      }
    >
      {!selected ? <InboxNone icon="envelope-simple" title={say('Select an inquiry to read', 'Выберите заявку')} /> : (
        <article className="max-w-3xl">
          <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-[28px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{selected.name}</h2>
              <p className="mt-1 text-[13px] text-adm-dim">{fmt(selected.createdAt, lang)}</p>
            </div>
            <Button look="calm" onClick={() => remove(selected.id)}><Icon name="trash" size={15} />{say('Delete', 'Удалить')}</Button>
          </header>

          <div className={`${TILES} sm:grid-cols-2`}>
            <Said label="Email" href={`mailto:${selected.email}`}>{selected.email}</Said>
            <Said label={say('Phone', 'Телефон')} href={selected.phone ? `tel:${selected.phone}` : undefined}>{selected.phone}</Said>
            <Said label={say('Company', 'Компания')}>{selected.company}</Said>
            <Said label={say('Service', 'Услуга')}>{selected.service}</Said>
            <Said label={say('Budget', 'Бюджет')}>{selected.budget}</Said>
            <Said label={say('Message', 'Сообщение')} wide>{selected.message}</Said>
          </div>

          <a href={`mailto:${selected.email}?subject=Re: ${selected.service || 'Your inquiry'}`} className={button('main', 'mt-5')}>
            {say('Reply by email', 'Ответить письмом')}<Icon name="arrow-up-right" size={14} />
          </a>
        </article>
      )}
    </Inbox>
  )
}
