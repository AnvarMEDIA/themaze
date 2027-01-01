'use client'

import { useAdminLang, useSay, useSpeak } from '@/components/admin/lang'
import { word, type AdminLang, type Two } from '@/lib/admin/lang'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  INTERN_STATUSES, INTERN_STATUS_LABELS, displayUrl, telegramUsername,
  type InternApplication, type InternshipSettings, type InternStatus,
} from '@/lib/internship'
import { formatPhoneNumberIntl } from 'react-phone-number-input'
import { ScrollStrip } from '@/components/admin/ScrollStrip'
import { InboxNone, InboxRow, InboxSearch, InboxWait, Said } from '@/components/admin/inbox'
import { Button, FIELD, Icon, Labelled, PRESS, TILES, button, cx, segment } from '@/components/admin/ui'

/**
 * The internship: the intake switch and the candidates.
 *
 * A candidate moves through statuses rather than read/unread: "new" is the
 * inbox, and every later status is a decision someone made. The note is the
 * studio's own memory of the person, kept next to what they sent.
 */

type Filter = 'all' | InternStatus

// One colour per status, so a long list can be read at a glance.
const STATUS_TONE: Record<InternStatus, string> = {
  new:       'bg-adm-red/15 text-adm-red-ink',
  test:      'bg-adm-yellow/15 text-adm-yellow-ink',
  interview: 'bg-adm-blue/15 text-adm-blue-ink',
  intern:    'bg-adm-ink/15 text-adm-ink',
  hired:     'bg-adm-green/15 text-adm-green-ink',
  rejected:  'bg-adm-ink/[0.06] text-adm-dim',
}

const FILTER_LABELS: Record<Filter, Two> = {
  all:       ['All', 'Все'],
  new:       ['New', 'Новые'],
  test:      ['Test task', 'Тестовое'],
  interview: ['Interview', 'Собеседование'],
  intern:    ['Interns', 'Стажёры'],
  hired:     ['Hired', 'В штате'],
  rejected:  ['Declined', 'Отказ'],
}

function fmtDate(iso: string, lang: AdminLang, withTime = true) {
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'Asia/Tashkent',
  }).format(new Date(iso))
}

function fmtDay(key: string, lang: AdminLang) {
  const [y, m, d] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)))
}

function StatusBadge({ status }: { status: InternStatus }) {
  return (
    <span className={`text-[12px] leading-snug px-2 py-0.5 rounded-[8px] whitespace-nowrap ${STATUS_TONE[status]}`}>
      {useSay()(...INTERN_STATUS_LABELS[status])}
    </span>
  )
}

export default function AdminInternshipPage() {
  const { lang, say } = useAdminLang()
  const speak = useSpeak()
  const [settings, setSettings] = useState<InternshipSettings | null>(null)
  const [items,    setItems]    = useState<InternApplication[]>([])
  const [loading,  setLoading]  = useState(true)
  const [toggling, setToggling] = useState(false)
  const [filter,   setFilter]   = useState<Filter>('all')
  const [query,    setQuery]    = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/internship', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data = await res.json() as { settings: InternshipSettings; applications: InternApplication[] }
      setSettings(data.settings)
      setItems(data.applications)
    } catch {
      toast.error(speak('Could not load the applications', 'Не удалось загрузить заявки'))
    } finally {
      setLoading(false)
    }
  }, [speak])

  useEffect(() => { load() }, [load])

  const toggleOpen = async () => {
    if (!settings || toggling) return
    const next = !settings.open
    if (!next && !confirm(say('Close the intake? The link leaves the menu, the form stops taking applications and the page is hidden from search.', 'Закрыть набор? Ссылка исчезнет из меню, форма перестанет принимать заявки, страница скроется из поиска.'))) return
    setToggling(true)
    try {
      const res = await fetch('/api/internship', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ open: next }),
      })
      if (!res.ok) throw new Error()
      setSettings(await res.json())
      toast.success(next ? say('The intake is open', 'Набор открыт') : say('The intake is closed', 'Набор закрыт'))
    } catch {
      toast.error(say('Could not save', 'Не удалось сохранить'))
    } finally {
      setToggling(false)
    }
  }

  const patch = async (id: string, body: { status?: InternStatus; note?: string }) => {
    const before = items
    // Optimistic: the click shows at once; a failure puts it back.
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, ...body, note: body.note ?? a.note } : a)))
    try {
      const res = await fetch(`/api/internship/${encodeURIComponent(id)}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      })
      if (!res.ok) throw new Error()
      const saved = await res.json() as InternApplication
      setItems((prev) => prev.map((a) => (a.id === id ? saved : a)))
      return true
    } catch {
      setItems(before)
      toast.error(say('Could not save', 'Не удалось сохранить'))
      return false
    }
  }

  const remove = async (a: InternApplication) => {
    if (!confirm(say(`Delete the application from “${a.name}”? This cannot be undone.`, `Удалить заявку «${a.name}»? Это нельзя отменить.`))) return
    try {
      const res = await fetch(`/api/internship/${encodeURIComponent(a.id)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      setItems((prev) => prev.filter((x) => x.id !== a.id))
      setSelectedId(null)
      toast.success(say('The application is deleted', 'Заявка удалена'))
    } catch {
      toast.error(say('Could not delete', 'Не удалось удалить'))
    }
  }

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: items.length, new: 0, test: 0, interview: 0, intern: 0, hired: 0, rejected: 0 }
    for (const a of items) c[a.status] += 1
    return c
  }, [items])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => items.filter((a) => {
    if (filter !== 'all' && a.status !== filter) return false
    if (!q) return true
    return [a.name, a.phone, a.email, a.telegram, a.city, a.portfolio, a.about, a.note]
      .some((v) => (v ?? '').toLowerCase().includes(q))
  }), [items, filter, q])

  const selected = items.find((a) => a.id === selectedId) ?? null

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-4 sm:px-4 sm:py-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{say('Internship', 'Стажировка')}</h1>
          <p className="mt-1 text-[13px] text-adm-dim">{say('Applications and the intake on the site', 'Заявки кандидатов и набор на сайте')}</p>
        </div>
        <a href="/ru/internship" target="_blank" rel="noreferrer" className={button('pill')}>
          {say('Open the page', 'Открыть страницу')}<Icon name="arrow-up-right" size={14} />
        </a>
      </div>

      {/* ── Intake switch ────────────────────────────────────────────────── */}
      <div className={cx('mb-2 flex items-center justify-between gap-4 rounded-adm-lg bg-adm-card p-4 sm:p-5', settings?.open && 'adm-glow-green')}>
        <div className="min-w-0">
          <p className="text-[20px] font-light leading-tight text-adm-ink">
            {settings ? (settings.open ? say('The intake is open', 'Набор открыт') : say('The intake is closed', 'Набор закрыт')) : '…'}
          </p>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-adm-dim">
            {settings?.open
              ? say(`“Internship” is in the menu and the footer, the form takes applications, and Google shows the vacancy. Open since ${fmtDay(settings.openedAt, lang)}`, `Ссылка «Стажировка» в меню и подвале, форма принимает заявки, вакансия видна в поиске Google. Открыт с ${fmtDay(settings.openedAt, lang)}`)
              : say('There is no link in the menu, the form takes nothing and the page is hidden from search. Opening starts a new intake dated today.', 'Ссылки в меню нет, форма не принимает заявки, страница скрыта от поиска. Открытие начнёт новый набор с сегодняшней датой.')}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!settings?.open}
          aria-label={say('The internship intake is open', 'Набор на стажировку открыт')}
          disabled={!settings || toggling}
          onClick={toggleOpen}
          className={cx('relative inline-flex h-8 w-14 shrink-0 items-center rounded-full', PRESS, settings?.open ? 'bg-adm-green' : 'bg-adm-ink/20')}
        >
          <span className={cx('inline-block h-6 w-6 rounded-full bg-adm-pill shadow-adm transition-transform duration-150 ease-out', settings?.open ? 'translate-x-[28px]' : 'translate-x-1')} />
        </button>
      </div>

      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <div className="mb-2 flex flex-col gap-2 lg:flex-row lg:items-center">
        <ScrollStrip current={filter} className="-mx-3 gap-1 px-3 sm:mx-0 sm:w-fit sm:max-w-full sm:rounded-adm sm:bg-adm-panel/70 sm:p-[3px]">
          {(['all', ...INTERN_STATUSES] as Filter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={segment(filter === f, '!px-3.5')}>
              {say(...FILTER_LABELS[f])} <span className="tabular-nums text-adm-dim">{counts[f]}</span>
            </button>
          ))}
        </ScrollStrip>
        <div className="lg:ml-auto lg:w-80"><InboxSearch value={query} onChange={setQuery} label={say('Search applications', 'Поиск по заявкам')} placeholder={say('Name, phone, city, text', 'Имя, телефон, город, текст')} /></div>
      </div>

      {/* ── List + detail ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 items-start gap-2 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className={cx('rounded-adm-lg bg-adm-panel p-1', selected && 'hidden lg:block')}>
          {loading ? <InboxWait /> : filtered.length === 0 ? (
            items.length === 0
              ? <InboxNone icon="student" title={say('No applications yet', 'Заявок пока нет')} hint={say('Applications from the site will appear here and in Telegram.', 'Заявки с сайта появятся здесь и придут в Telegram.')} />
              : <InboxNone icon="magnifying-glass" title={say('Nothing found', 'Ничего не найдено')} />
          ) : (
            <ul className="max-h-[70vh] space-y-[3px] overflow-y-auto rounded-adm">
              {filtered.map((a) => (
                <li key={a.id}>
                  <InboxRow
                    name={a.name}
                    text={[a.city, displayUrl(a.portfolio)].filter(Boolean).join(' · ')}
                    when={fmtDate(a.createdAt, lang)}
                    on={selectedId === a.id}
                    onOpen={() => setSelectedId(a.id)}
                    mark={
                      <>
                        {a.notifyError && <span title={`Telegram: ${a.notifyError}`} className="inline-flex items-center gap-1 text-adm-yellow-ink"><Icon name="warning" size={12} />{say('not sent to Telegram', 'не пришло в Telegram')}</span>}
                        <span className="ml-auto"><StatusBadge status={a.status} /></span>
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={selected ? 'min-w-0' : 'hidden lg:block'}>
          {selected ? (
            <Detail
              key={selected.id}
              app={selected}
              onBack={() => setSelectedId(null)}
              onStatus={(status) => patch(selected.id, { status })}
              onNote={(note) => patch(selected.id, { note })}
              onDelete={() => remove(selected)}
            />
          ) : (
            <div className="rounded-adm-lg bg-adm-panel">
              <InboxNone
                icon="user"
                title={items.length > 0
                  ? say(`${items.length} ${word(lang, items.length, ['application', 'applications'], ['заявка', 'заявки', 'заявок'])} · choose one to read`, `${items.length} ${word(lang, items.length, ['application', 'applications'], ['заявка', 'заявки', 'заявок'])} · выберите кандидата`)
                  : say('The candidate will be shown here', 'Здесь будет карточка кандидата')}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ── One candidate ───────────────────────────────────────────────────────── */

function Detail({
  app, onBack, onStatus, onNote, onDelete,
}: {
  app: InternApplication
  onBack: () => void
  onStatus: (s: InternStatus) => Promise<boolean>
  onNote: (note: string) => Promise<boolean>
  onDelete: () => void
}) {
  const { lang, say } = useAdminLang()
  const [note, setNote] = useState(app.note ?? '')
  const [savingNote, setSavingNote] = useState(false)
  // Clicking "Save" blurs the textarea first, so both handlers fire in one
  // gesture; the refs make the second one see the first and stand down.
  const inFlight  = useRef(false)
  const savedNote = useRef((app.note ?? '').trim())
  const noteDirty = note.trim() !== (app.note ?? '').trim()
  const tg = telegramUsername(app.telegram)

  const saveNote = async () => {
    const next = note.trim()
    if (inFlight.current || next === savedNote.current) return
    inFlight.current = true
    setSavingNote(true)
    if (await onNote(next)) {
      savedNote.current = next
      toast.success(say('The note is saved', 'Заметка сохранена'))
    }
    inFlight.current = false
    setSavingNote(false)
  }

  const contacts: Array<{ label: string; value: string; href?: string }> = [
    { label: say('Phone', 'Телефон'), value: formatPhoneNumberIntl(app.phone) || app.phone, href: `tel:${app.phone}` },
    ...(app.telegram
      ? [{ label: 'Telegram', value: tg ? `@${tg}` : app.telegram, href: tg ? `https://t.me/${tg}` : undefined }]
      : []),
    ...(app.email ? [{ label: 'Email', value: app.email, href: `mailto:${app.email}` }] : []),
    ...(app.city ? [{ label: say('City', 'Город'), value: app.city }] : []),
  ]

  return (
    <article className="rounded-adm-lg bg-adm-panel p-4 sm:p-5">
      <Button look="calm" onClick={onBack} className="mb-5 lg:hidden"><Icon name="caret-left" size={14} />{say('All applications', 'Все заявки')}</Button>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-[28px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{app.name}</h2>
          <p className="mt-1 text-[13px] text-adm-dim">
            {fmtDate(app.createdAt, lang)}
            {app.locale === 'en' ? say(' · from the English site', ' · с английской версии сайта') : ''}
          </p>
        </div>
        <Button look="calm" onClick={onDelete}><Icon name="trash" size={15} />{say('Delete', 'Удалить')}</Button>
      </header>

      <p className="mb-2 text-[13px] font-medium text-adm-soft">{say('Status', 'Статус')}</p>
      <div className="mb-6 flex flex-wrap gap-1" role="radiogroup" aria-label={say('Status of the candidate', 'Статус кандидата')}>
        {INTERN_STATUSES.map((s) => {
          const active = app.status === s
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => { if (!active) void onStatus(s) }}
              className={cx('inline-flex h-11 items-center rounded-adm-sm px-4 text-[13px] font-medium sm:h-10', PRESS, active ? STATUS_TONE[s] : 'bg-adm-card text-adm-soft hover:bg-adm-pill hover:text-adm-ink')}
            >
              {say(...INTERN_STATUS_LABELS[s])}
            </button>
          )
        })}
      </div>

      <div className={`${TILES} sm:grid-cols-2`}>
        {contacts.map((c) => <Said key={c.label} label={c.label} href={c.href}>{c.value}</Said>)}
        <Said label={say('About', 'О себе')} wide>{app.about}</Said>
      </div>

      <a href={app.portfolio} target="_blank" rel="noopener noreferrer nofollow" aria-label={say(`Portfolio: ${displayUrl(app.portfolio)}`, `Портфолио: ${displayUrl(app.portfolio)}`)} className={button('main', 'mt-3 max-w-full')}>
        <span className="truncate">{displayUrl(app.portfolio)}</span><Icon name="arrow-up-right" size={14} />
      </a>

      <div className="mt-6">
        <Labelled label={say('Note of the studio', 'Заметка студии')}>
          <textarea
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
            placeholder={say('Impression, date of the interview, test task… Seen only here.', 'Впечатление, дата собеседования, тестовое… Видно только в админке.')}
            className={cx(FIELD, '!h-auto resize-y !bg-adm-card py-3')}
          />
        </Labelled>
        {noteDirty && (
          <div className="mt-2 flex justify-end">
            <Button onClick={saveNote} disabled={savingNote}>{savingNote ? say('Saving…', 'Сохраняем…') : say('Save the note', 'Сохранить заметку')}</Button>
          </div>
        )}
      </div>
    </article>
  )
}
