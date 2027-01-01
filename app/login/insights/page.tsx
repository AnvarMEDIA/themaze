'use client'

import { useAdminLang, useSpeak } from '@/components/admin/lang'
import type { AdminLang } from '@/lib/admin/lang'
import { tone } from '@/lib/admin/theme'
import { InboxSearch } from '@/components/admin/inbox'
import { Icon, IconButton, PAGE, PageTitle, TILE, button, segment } from '@/components/admin/ui'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import type { Post } from '@/lib/posts'
import { postLocales, postName, postText } from '@/lib/postText'
import { ImportPosts } from '@/components/admin/ImportPosts'
import { showUndoToast } from '@/components/admin/UndoToast'
import { formatSiteTime } from '@/lib/siteTime'

// The publication date on the studio's clock (lib/siteTime).
function fmt(iso: string, lang: AdminLang) {
  return formatSiteTime(iso, lang === 'ru' ? 'ru-RU' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function AdminInsightsPage() {
  const { lang, say } = useAdminLang()
  const speak = useSpeak()
  const [posts, setPosts]     = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery]     = useState('')
  const [filter, setFilter]   = useState<'all' | 'published' | 'draft'>('all')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/insights', { cache: 'no-store' })
      setPosts(await res.json())
    } catch {
      toast.error(speak('Could not load the posts', 'Не удалось загрузить статьи'))
    } finally {
      setLoading(false)
    }
  }, [speak])

  useEffect(() => { load() }, [load])

  const handleDelete = async (id: string, title: string) => {
    const prev = posts
    setPosts((p) => p.filter((x) => x.id !== id))
    try {
      const res = await fetch(`/api/insights/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      showUndoToast({
        message: say(`“${title}” is deleted`, `«${title}» удалено`),
        undoLabel: say('Undo', 'Вернуть'),
        doneLabel: say('It is back', 'Возвращено'),
        failLabel: say('Could not undo', 'Не удалось вернуть'),
        onUndo: async () => {
          const r = await fetch(`/api/insights/${id}?action=restore`, { method: 'POST' })
          if (!r.ok) throw new Error()
          load()
        },
      })
    } catch {
      setPosts(prev)
      toast.error(say('Delete failed', 'Не удалось удалить'))
    }
  }

  const q = query.trim().toLowerCase()
  const filtered = posts.filter((p) => {
    if (filter !== 'all' && p.status !== filter) return false
    if (!q) return true
    return (
      p.title.toLowerCase().includes(q) ||
      (p.titleRu ?? '').toLowerCase().includes(q) ||
      (p.titleUz ?? '').toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.tags.join(' ').toLowerCase().includes(q)
    )
  })

  const counts = {
    all: posts.length,
    published: posts.filter((p) => p.status === 'published').length,
    draft: posts.filter((p) => p.status === 'draft').length,
  }

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Insights', 'Статьи')}
        hint={loading ? undefined : say(`${counts.all} in all · ${counts.published} published · ${counts.draft} drafts`, `Всего ${counts.all} · опубликовано ${counts.published} · черновиков ${counts.draft}`)}
        action={<>
          <ImportPosts onDone={load} />
          <Link href="/login/insights/new" className={button('main')}><Icon name="plus" size={14} />{say('New post', 'Новая статья')}</Link>
        </>}
      />

      <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex w-fit gap-1 rounded-adm bg-adm-panel/70 p-[3px]">
          {(['all', 'published', 'draft'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={segment(filter === f, '!px-3.5')}>
              {f === 'all' ? say('All', 'Все') : f === 'published' ? say('Published', 'Опубликованные') : say('Drafts', 'Черновики')} <span className="tabular-nums text-adm-dim">{counts[f]}</span>
            </button>
          ))}
        </div>
        <div className="sm:ml-auto sm:w-80"><InboxSearch value={query} onChange={setQuery} label={say('Search insights', 'Поиск по статьям')} placeholder={say('Title, slug, tags', 'Название, адрес, теги')} /></div>
      </div>

      <div className="rounded-adm-lg bg-adm-panel p-1">
        {loading ? (
          <div className="space-y-[3px]">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-[68px] animate-pulse rounded-adm bg-adm-card" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-adm-dim mb-3">
              {posts.length === 0 ? say('No posts yet.', 'Статей пока нет.') : say('No posts match your filters.', 'Под фильтры ничего не подходит.')}
            </p>
            {posts.length === 0 && (
              <Link href="/login/insights/new" className="text-[14px] text-adm-ink underline underline-offset-4">
                {say('Write your first post', 'Написать первую')}
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-[3px]">{filtered.map((p) => {
            const languages = postLocales(p)
            const words = postText(p, languages[0]).body.split(/\s+/).length
            const mins  = Math.max(1, Math.round(words / 200))
            const state = (
              <span className="flex items-center gap-2 text-adm-soft">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: tone(p.status === 'published' ? 'green' : 'yellow') }} />
                {p.status === 'published' ? say('Published', 'На сайте') : say('Draft', 'Черновик')}
              </span>
            )
            return (
              <div key={p.id} className={`${TILE} flex min-h-[68px] items-center gap-4 py-2.5 pl-4 pr-2`}>
                <div className="min-w-0 flex-1">
                  <Link href={`/login/insights/${p.id}`} className="text-[14px] leading-snug text-adm-ink underline-offset-4 hover:underline max-sm:line-clamp-2 sm:block sm:truncate">{postName(p)}</Link>
                  <p className="mt-0.5 truncate text-[12px] text-adm-dim">
                    /{p.slug} · {languages.length ? languages.join(', ').toUpperCase() : say('no text yet', 'текста пока нет')}
                  </p>
                  <span className="mt-1 block text-[12px] sm:hidden">{state}</span>
                </div>
                <span className="w-[92px] shrink-0 text-[13px] max-sm:hidden">{state}</span>
                <span className="hidden w-16 text-[13px] text-adm-dim md:block">{mins} {say('min', 'мин')}</span>
                <span className="hidden w-28 text-[13px] text-adm-dim md:block">{fmt(p.publishedAt, lang)}</span>
                <span className="flex shrink-0">
                  {/* In the first language it has: there is no page in the others. */}
                  {languages.length > 0 && (
                    <a
                      href={`${languages[0] === 'en' ? '' : `/${languages[0]}`}/insights/${p.slug}${p.status === 'published' ? '' : '/preview'}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={say(`${p.status === 'published' ? 'View' : 'Preview'}: ${postName(p)}`, `${p.status === 'published' ? 'Открыть' : 'Предпросмотр'}: ${postName(p)}`)}
                      title={p.status === 'published' ? say('View', 'Открыть') : say('Preview', 'Предпросмотр')}
                      className={button('quiet', '!w-11 !px-0 max-sm:hidden sm:!w-10')}
                    >
                      <Icon name="eye" size={17} />
                    </a>
                  )}
                  <Link href={`/login/insights/${p.id}`} aria-label={say(`Edit: ${postName(p)}`, `Изменить: ${postName(p)}`)} title={say('Edit', 'Изменить')} className={button('quiet', '!w-11 !px-0 sm:!w-10')}><Icon name="note-pencil" size={17} /></Link>
                  <IconButton icon="trash" label={say(`Delete: ${postName(p)}`, `Удалить: ${postName(p)}`)} hint={say('Delete', 'Удалить')} onClick={() => handleDelete(p.id, postName(p))} />
                </span>
              </div>
            )
          })}</div>
        )}
      </div>
    </div>
  )
}
