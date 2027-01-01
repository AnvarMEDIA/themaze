'use client'

import { useAdminLang, useSay, useSpeak } from '@/components/admin/lang'
import { word, type AdminLang } from '@/lib/admin/lang'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import type { Brief } from '@/lib/briefs'
import { formatSiteTime } from '@/lib/siteTime'
import { Inbox, InboxFilter, InboxNone, InboxRow, InboxSearch, InboxWait, Said } from '@/components/admin/inbox'
import { Button, Icon, TILES, button, segment } from '@/components/admin/ui'

type FilterKey = 'all' | 'unread' | 'read'
type PdfLang = 'ru' | 'en'

/**
 * How a sent brief's option ids read: the form's current wording, from the
 * editor (/login/briefs/form), so a renamed or added service shows here as
 * it does on the site. Until it arrives, or if it cannot, an id stands in.
 */
interface OptionLabels {
  services: Record<string, string>
  styles:   Record<string, string>
  palettes: Record<string, { label: string; swatches: string[] }>
}
const NO_LABELS: OptionLabels = { services: {}, styles: {}, palettes: {} }

// On the studio's clock, wherever the admin is opened (lib/siteTime).
function fmt(iso: string, lang: AdminLang) {
  return formatSiteTime(iso, lang === 'ru' ? 'ru-RU' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function BriefsPage() {
  const { lang, say } = useAdminLang()
  const speak = useSpeak()
  const [items,    setItems]    = useState<Brief[]>([])
  const [loading,  setLoading]  = useState(true)
  const [selected, setSelected] = useState<Brief | null>(null)
  const [filter,   setFilter]   = useState<FilterKey>('all')
  const [query,    setQuery]    = useState('')
  const [allLabels, setLabels]  = useState<Partial<Record<AdminLang, OptionLabels>>>({})

  const load = useCallback(async () => {
    // The labels come with the list, so the list never shows bare ids first.
    const labelsReq = fetch('/api/brief-content', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { labels?: Partial<Record<AdminLang, OptionLabels>> } | null) => { if (data?.labels) setLabels(data.labels) })
      .catch(() => {})
    try {
      const res = await fetch('/api/brief', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const list: Brief[] = await res.json()
      await labelsReq
      setItems(list)
    } catch {
      toast.error(speak('Could not load the briefs', 'Не удалось загрузить брифы'))
    } finally {
      setLoading(false)
    }
  }, [speak])

  const labels = allLabels[lang] ?? NO_LABELS
  const service = (id: string) => labels.services[id] ?? id

  useEffect(() => { load() }, [load])

  const open = async (item: Brief) => {
    setSelected(item)
    if (!item.read) {
      await fetch('/api/brief', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: item.id }),
      })
      setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, read: true } : i))
    }
  }

  const remove = async (id: string) => {
    if (!confirm(say('Delete this brief?', 'Удалить этот бриф?'))) return
    await fetch(`/api/brief?id=${id}`, { method: 'DELETE' })
    setItems((prev) => prev.filter((i) => i.id !== id))
    if (selected?.id === id) setSelected(null)
    toast.success(say('Deleted', 'Удалено'))
  }

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => items.filter((i) => {
    if (filter === 'read'   && !i.read) return false
    if (filter === 'unread' &&  i.read) return false
    if (!q) return true
    return (
      i.name.toLowerCase().includes(q) ||
      (i.email ?? '').toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      (i.company ?? '').toLowerCase().includes(q) ||
      i.services.some((s) => s.toLowerCase().includes(q))
    )
  }), [items, filter, q])

  const unread = items.filter((i) => !i.read).length

  return (
    <Inbox
      reading={Boolean(selected)}
      onBack={() => setSelected(null)}
      back={say('All briefs', 'Все брифы')}
      list={
        <>
          <div className="shrink-0 space-y-2 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="flex items-baseline gap-2.5 text-[26px] font-light leading-tight tracking-[-0.02em] text-adm-ink">
                {say('Briefs', 'Брифы')}{unread > 0 && <span className="text-[13px] tracking-normal text-adm-red-ink">{unread} {word(lang, unread, ['new', 'new'], ['новый', 'новых', 'новых'])}</span>}
              </h1>
              <Link href="/login/briefs/form" className={button('pill', 'text-[13px]')} title={say('The questions and answers of the brief on the site', 'Вопросы и варианты ответов в брифе на сайте')}>
                <Icon name="note-pencil" size={15} />{say('Edit form', 'Форма брифа')}
              </Link>
            </div>
            <InboxSearch value={query} onChange={setQuery} label={say('Search briefs', 'Поиск по брифам')} placeholder={say('Name, email, project', 'Имя, email, проект')} />
            <InboxFilter
              value={filter}
              onChange={setFilter}
              options={[{ id: 'all', name: say('All', 'Все'), count: items.length }, { id: 'unread', name: say('Unread', 'Новые'), count: unread }, { id: 'read', name: say('Read', 'Прочитанные'), count: items.length - unread }]}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-1 pt-0">
            {loading ? <InboxWait /> : filtered.length === 0 ? (
              items.length === 0
                ? <InboxNone icon="clipboard-text" title={say('No briefs yet', 'Брифов пока нет')} hint={say('Client briefs will appear here.', 'Здесь появятся брифы клиентов.')} />
                : <InboxNone icon="magnifying-glass" title={say('Nothing matches your filters', 'Под фильтры ничего не подходит')} />
            ) : (
              <ul className="space-y-[3px]">
                {filtered.map((item) => (
                  <li key={item.id}>
                    <InboxRow
                      name={item.name}
                      text={`${item.company ? `${item.company} — ` : ''}${item.services[0] ? service(item.services[0]) : item.description.slice(0, 60)}`}
                      when={fmt(item.createdAt, lang)}
                      unread={!item.read}
                      on={selected?.id === item.id}
                      onOpen={() => open(item)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      }
    >
      {!selected ? <InboxNone icon="clipboard-text" title={say('Select a brief to read', 'Выберите бриф')} /> : (
        <article className="max-w-3xl">
          <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-[28px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{selected.name}</h2>
              <p className="mt-1 text-[13px] text-adm-dim">{selected.company ? `${selected.company} · ` : ''}{fmt(selected.createdAt, lang)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PdfDownload id={selected.id} />
              <Button look="calm" onClick={() => remove(selected.id)}><Icon name="trash" size={15} />{say('Delete', 'Удалить')}</Button>
            </div>
          </header>

          <Part title={say('Contact', 'Контакты')}>
            <Said label={say('Phone', 'Телефон')} href={`tel:${selected.phone}`}>{selected.phone}</Said>
            <Said label="Email" href={`mailto:${selected.email}`}>{selected.email}</Said>
            {selected.website && (
              <Said label={say('Website', 'Сайт')} href={/^https?:\/\//.test(selected.website) ? selected.website : `https://${selected.website}`}>{selected.website}</Said>
            )}
          </Part>

          <Part title={say('Project', 'Проект')}>
            {selected.services.length > 0 && <Said label={say('Services', 'Услуги')} wide><Tags of={selected.services.map(service)} /></Said>}
            <Said label={say('Description', 'Описание')} wide>{selected.description}</Said>
            <Said label={say('Goals', 'Цели')} wide>{selected.goals}</Said>
            <Said label={say('Target audience', 'Аудитория')} wide>{selected.audience}</Said>
            <Said label={say('Competitors and references', 'Конкуренты и референсы')} wide>{selected.competitors}</Said>
          </Part>

          {(selected.styles.length > 0 || selected.colors.length > 0 || selected.refLinks) && (
            <Part title={say('Visual direction', 'Стиль')}>
              {selected.styles.length > 0 && <Said label={say('Aesthetic', 'Стилистика')} wide><Tags of={selected.styles.map((v) => labels.styles[v] ?? v)} /></Said>}
              {selected.colors.length > 0 && (
                <Said label={say('Colour mood', 'Цвета')} wide>
                  <ul className="space-y-2 pt-1">
                    {selected.colors.map((c) => {
                      const palette = labels.palettes[c]
                      return (
                        <li key={c} className="flex items-center gap-3 text-[14px]">
                          <span className="flex gap-1">
                            {(palette?.swatches ?? []).map((hex, i) => <span key={i} className="h-6 w-6 rounded-[8px] ring-1 ring-adm-ink/10" style={{ backgroundColor: hex }} />)}
                          </span>
                          {palette?.label ?? c}
                        </li>
                      )
                    })}
                  </ul>
                </Said>
              )}
              <Said label={say('Reference links', 'Ссылки-референсы')} wide mono>{selected.refLinks}</Said>
            </Part>
          )}

          {(selected.timeline || selected.budget || selected.source || selected.notes) && (
            <Part title={say('Timeline and budget', 'Сроки и бюджет')}>
              <Said label={say('Timeline', 'Сроки')}>{selected.timeline}</Said>
              <Said label={say('Budget', 'Бюджет')}>{selected.budget}</Said>
              <Said label={say('How they found us', 'Откуда узнали')} wide>{selected.source}</Said>
              <Said label={say('Additional notes', 'Дополнительно')} wide>{selected.notes}</Said>
            </Part>
          )}

          {(selected.email || selected.phone) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {selected.email && (
                <a href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.services[0] ? service(selected.services[0]) : 'Your brief'}`)}`} className={button('main')}>
                  {say('Reply by email', 'Ответить письмом')}<Icon name="arrow-up-right" size={14} />
                </a>
              )}
              {selected.phone && <a href={`tel:${selected.phone}`} className={button('calm')}><Icon name="phone" size={15} />{say('Call', 'Позвонить')}</a>}
            </div>
          )}
        </article>
      )}
    </Inbox>
  )
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <h3 className="mb-3 text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink">{title}</h3>
      <div className={`${TILES} sm:grid-cols-2`}>{children}</div>
    </section>
  )
}

function Tags({ of }: { of: string[] }) {
  return <span className="flex flex-wrap gap-1 pt-1">{of.map((v) => <span key={v} className="rounded-[10px] bg-adm-ink/[0.07] px-2.5 py-1 text-[13px] leading-snug">{v}</span>)}</span>
}

/* ── PDF ───────────────────────────────────────────────────────────────── */

const PDF_LANG_KEY = 'maze-admin-brief-pdf-lang'

/** "Бриф — Name — 2026-11-12.pdf" from the response, as the server named it. */
function fileNameFrom(disposition: string | null): string | null {
  if (!disposition) return null
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (utf8) {
    try { return decodeURIComponent(utf8[1]) } catch { /* fall through */ }
  }
  return /filename="([^"]+)"/i.exec(disposition)?.[1] ?? null
}

/**
 * The brief as a real PDF file (app/api/brief/[id]/pdf), in the language
 * picked beside the button; the choice is remembered on this device.
 * Fetched rather than linked, so a failure is a message here, not a page of
 * JSON in a new tab, and the button can say it is working: the first PDF
 * after a quiet spell takes a second or two.
 */
function PdfDownload({ id }: { id: string }) {
  const say = useSay()
  // Read on the first render: this shows only once a brief is picked, never
  // in the server's HTML, so there is nothing for it to disagree with.
  const [lang, setLang] = useState<PdfLang>(() => {
    try { return localStorage.getItem(PDF_LANG_KEY) === 'en' ? 'en' : 'ru' } catch { return 'ru' }
  })
  const [busy, setBusy] = useState(false)

  const pick = (next: PdfLang) => {
    setLang(next)
    try { localStorage.setItem(PDF_LANG_KEY, next) } catch { /* not remembered */ }
  }

  const download = async () => {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch(`/api/brief/${encodeURIComponent(id)}/pdf?lang=${lang}`, { cache: 'no-store' })
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string } | null
        throw new Error(data?.error || say('Could not make the PDF', 'Не удалось сделать PDF'))
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileNameFrom(res.headers.get('Content-Disposition')) ?? `brief-${id}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      // Long enough for the browser to start saving it.
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Could not make the PDF', 'Не удалось сделать PDF'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <div role="group" aria-label={say('PDF language', 'Язык PDF')} className="inline-flex gap-0.5">
        {(['ru', 'en'] as const).map((l) => (
          <button key={l} type="button" onClick={() => pick(l)} aria-pressed={lang === l} className={segment(lang === l, '!px-3')}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      <Button
        onClick={download}
        disabled={busy}
        aria-busy={busy}
        title={lang === 'ru' ? say('Download the brief as a PDF, in Russian', 'Скачать бриф в PDF на русском') : say('Download the brief as a PDF, in English', 'Скачать бриф в PDF на английском')}
      >
        {busy ? <IconSpinner /> : <Icon name="download-simple" size={15} />}
        PDF
      </Button>
    </div>
  )
}

function IconSpinner() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="animate-spin motion-reduce:animate-none">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.8" />
      <path d="M14 8a6 6 0 00-6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
