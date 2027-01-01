'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { InboxSearch } from '@/components/admin/inbox'
import { ScrollStrip } from '@/components/admin/ScrollStrip'
import { useAdminLang } from '@/components/admin/lang'
import { Button, Handle, Icon, IconButton, Insight, LIFTED, PAGE, PRESS, PageTitle, TILES, Triangle, button, cx, segment } from '@/components/admin/ui'
import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { Reorder, useDragControls, useReducedMotion } from 'framer-motion'
import type { Project, ProjectCategory } from '@/lib/types'
import { CATEGORY_LABELS, CATEGORY_LABELS_RU } from '@/lib/utils'
import toast from 'react-hot-toast'
import { showUndoToast } from '@/components/admin/UndoToast'

type Views = { total: number; week: number }
type MoveDir = 'earlier' | 'later'

export default function AdminProjectsPage() {
  const say = useSay()
  const speak = useSpeak()
  const { locale } = useAdminLang()
  const [projects, setProjects] = useState<Project[]>([])
  const [views,    setViews]    = useState<Record<string, Views>>({})
  // Whether the counts came in: until they do, or if they cannot, a card says "—", not 0.
  const [viewsKnown, setViewsKnown] = useState(false)
  const [loading,  setLoading]  = useState(true)
  const [filter,   setFilter]   = useState<string>('all')
  const [query,    setQuery]    = useState('')
  const [savingOrder, setSavingOrder] = useState(false)
  const [refreshingViews, setRefreshingViews] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    try {
      const res  = await fetch('/api/portfolio', { cache: 'no-store' })
      const data = await res.json() as Project[]
      setProjects(data)
    } catch {
      toast.error(speak('Could not load the projects', 'Не удалось загрузить проекты'))
    } finally {
      setLoading(false)
    }
  }, [speak])

  useEffect(() => { load() }, [load])

  // Each project page's views of all time and of the last 7 days
  // (lib/stats/store, readPageViews): the cards' chips and the "Week views"
  // KPI. A failure must not break the grid, and must not pass for 0 views.
  const loadViews = useCallback(async () => {
    try {
      const res  = await fetch('/api/analytics/pages', { cache: 'no-store' })
      if (!res.ok) { setViewsKnown(false); return }
      const data = await res.json() as { pages?: Record<string, Views> }
      const next: Record<string, Views> = {}
      for (const [path, counts] of Object.entries(data.pages ?? {})) {
        if (path.startsWith('/portfolio/')) next[path.slice('/portfolio/'.length)] = counts
      }
      setViews(next)
      setViewsKnown(true)
    } catch {
      setViewsKnown(false)
    }
  }, [])

  useEffect(() => { void loadViews() }, [loadViews])

  const refreshViews = async () => {
    setRefreshingViews(true)
    try { await loadViews() } finally { setRefreshingViews(false) }
  }

  const handleDelete = async (id: string, title: string) => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null }
    const prev = projects
    setProjects((p) => p.filter((x) => x.id !== id))
    try {
      const res = await fetch(`/api/portfolio/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      showUndoToast({
        message: say(`“${title}” is deleted`, `«${title}» удалено`),
        undoLabel: say('Undo', 'Вернуть'),
        doneLabel: say('It is back', 'Возвращено'),
        failLabel: say('Could not undo', 'Не удалось вернуть'),
        onUndo: async () => {
          const r = await fetch(`/api/portfolio/${id}?action=restore`, { method: 'POST' })
          if (!r.ok) throw new Error()
          load()
        },
      })
    } catch {
      setProjects(prev)
      toast.error(say('Delete failed', 'Не удалось удалить'))
    }
  }

  const persistOrder = useCallback(async (ordered: Project[]) => {
    setSavingOrder(true)
    try {
      const res = await fetch('/api/portfolio/reorder', {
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

  const handleReorder = (next: Project[]) => {
    setProjects(next)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => persistOrder(next), 400)
  }

  // The arrows on a card: one place earlier or later, saved like a drag.
  // The card's DOM node moves, which drops the focus; it is put back on the
  // same arrow (the other one at an end), so a few presses walk the card
  // along, and the new place is read out.
  const [focusAfterMove, setFocusAfterMove] = useState<{ id: string; dir: MoveDir } | null>(null)
  const [moveNote, setMoveNote] = useState('')
  const move = (id: string, dir: MoveDir) => {
    const from = projects.findIndex((p) => p.id === id)
    const to = dir === 'earlier' ? from - 1 : from + 1
    if (from < 0 || to < 0 || to >= projects.length) return
    const next = [...projects]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    handleReorder(next)
    setFocusAfterMove({ id, dir })
    setMoveNote(`${moved.title}: position ${to + 1} of ${next.length}`)
  }
  useEffect(() => {
    if (!focusAfterMove) return
    const { id, dir } = focusAfterMove
    const same = document.getElementById(`move-${dir}-${id}`) as HTMLButtonElement | null
    const other = document.getElementById(`move-${dir === 'earlier' ? 'later' : 'earlier'}-${id}`)
    ;(same && !same.disabled ? same : other)?.focus()
    setFocusAfterMove(null)
  }, [focusAfterMove])

  const categories = useMemo(
    () => Array.from(new Set(projects.flatMap((p) => p.categories))),
    [projects],
  )
  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => projects
    .filter((p) => filter === 'all' || p.categories.includes(filter as ProjectCategory))
    .filter((p) => !q || (
      p.title.toLowerCase().includes(q) ||
      (p.titleRu ?? '').toLowerCase().includes(q) ||
      p.client.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q)
    )),
    [projects, filter, q],
  )

  const featured       = projects.filter((p) => p.featured).length
  const drafts         = projects.filter((p) => p.status === 'draft').length
  const dragEnabled    = filter === 'all' && !q
  const weekViewsTotal = Object.values(views).reduce((s, v) => s + v.week, 0)

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Projects', 'Проекты')}
        hint={<>{say('The portfolio, in the order of the site', 'Портфолио в том же порядке, что на сайте')}{savingOrder && <span className="text-adm-yellow-ink"> {say('· saving order…', '· сохраняю порядок…')}</span>}</>}
        action={<Link href="/admin/projects/new" className={button('main')}><Icon name="plus" size={14} />{say('New project', 'Новый проект')}</Link>}
      />

      <div className={cx(TILES, 'mb-2 grid-cols-2 lg:grid-cols-4')}>
        <Insight title={say('Total', 'Всего')} loading={loading} value={projects.length.toLocaleString(locale)} />
        <Insight title={say('Drafts', 'Черновики')} loading={loading} value={drafts.toLocaleString(locale)} glow={drafts > 0 ? 'yellow' : undefined} />
        <Insight title={say('Featured', 'На главной')} loading={loading} value={featured.toLocaleString(locale)} />
        <Insight title={say('Views this week', 'Просмотры за неделю')} loading={loading} value={weekViewsTotal.toLocaleString(locale)} />
      </div>

      <div className="mb-2 flex flex-col gap-2 lg:flex-row lg:items-center">
        <ScrollStrip current={filter} className="min-w-0 gap-1 rounded-adm bg-adm-panel/70 p-[3px]">
          {['all', ...categories].map((cat) => {
            const active = filter === cat
            const count  = cat === 'all'
              ? projects.length
              : projects.filter((p) => p.categories.includes(cat as ProjectCategory)).length
            return (
              <button key={cat} type="button" aria-pressed={active} aria-current={active || undefined} onClick={() => setFilter(cat)} className={segment(active, 'shrink-0 !px-3.5')}>
                {cat === 'all' ? say('All', 'Все') : say(CATEGORY_LABELS[cat] ?? cat, CATEGORY_LABELS_RU[cat] ?? cat)}
                <span className="tabular-nums text-adm-dim">{count}</span>
              </button>
            )
          })}
        </ScrollStrip>
        <div className="shrink-0 lg:ml-auto lg:w-72"><InboxSearch value={query} onChange={setQuery} label={say('Search projects', 'Поиск по проектам')} placeholder={say('Title, client, slug', 'Название, клиент, адрес')} /></div>
      </div>

      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <p className="text-[12px] leading-relaxed text-adm-dim">
          {dragEnabled
            ? say('Drag a card by its dots or use the arrows to change the order.', 'Перетащите карточку за точки или меняйте порядок стрелками.')
            : say('To change the order, clear the search and choose All.', 'Чтобы менять порядок, очистите поиск и выберите «Все».')}
        </p>
        <p className="sr-only" aria-live="polite">{moveNote}</p>
        <Button look="quiet" onClick={refreshViews} disabled={refreshingViews} aria-label={say('Refresh view counts', 'Обновить просмотры')} className="shrink-0 !px-3 text-[13px]">
          <Icon name="arrow-clockwise" size={15} className={refreshingViews ? 'motion-safe:animate-spin' : ''} />
          <span className="max-sm:hidden">{refreshingViews ? say('Refreshing…', 'Обновляю…') : say('Refresh views', 'Обновить просмотры')}</span>
        </Button>
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="overflow-hidden rounded-adm-lg bg-adm-card">
              <div className="aspect-[16/9] bg-adm-ink/[0.06] animate-pulse" />
              <div className="space-y-3 p-4">
                <div className="h-5 w-3/4 rounded bg-adm-ink/[0.06] animate-pulse" />
                <div className="h-4 w-1/2 rounded bg-adm-ink/[0.06] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty — no projects at all */}
      {!loading && projects.length === 0 && (
        <div className="adm-glow rounded-adm-lg bg-adm-panel px-5 py-20 text-center">
          <p className="text-[22px] font-light text-adm-ink">{say('No projects yet', 'Проектов пока нет')}</p>
          <p className="mx-auto mb-6 mt-2 max-w-sm text-[14px] leading-relaxed text-adm-dim">{say('Create the first case and it will appear in the portfolio.', 'Создайте первый кейс, и он появится в портфолио.')}</p>
          <Link href="/admin/projects/new" className={button('main')}><Icon name="plus" size={14} />{say('New project', 'Новый проект')}</Link>
        </div>
      )}

      {/* Empty — filtered to nothing */}
      {!loading && projects.length > 0 && filtered.length === 0 && (
        <div className="rounded-adm-lg bg-adm-panel px-5 py-16 text-center">
          <p className="text-[15px] text-adm-ink">{say('No projects match your filters', 'Под фильтры ничего не подходит')}</p>
          <Button look="calm" onClick={() => { setQuery(''); setFilter('all') }} className="mt-4">{say('Clear filters', 'Сбросить фильтры')}</Button>
        </div>
      )}

      {/* Card grid — drag-and-drop enabled when filter is "all" + no search */}
      {!loading && filtered.length > 0 && dragEnabled && (
        <Reorder.Group
          axis="y"
          values={projects}
          onReorder={handleReorder}
          as="div"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {projects.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              draggable
              place={{ position: i + 1, count: projects.length, onMove: (dir) => move(project.id, dir) }}
              views={viewsKnown ? views[project.slug] ?? { total: 0, week: 0 } : undefined}
              onDelete={handleDelete}
            />
          ))}
        </Reorder.Group>
      )}

      {/* Filtered grid — no drag */}
      {!loading && filtered.length > 0 && !dragEnabled && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              draggable={false}
              views={viewsKnown ? views[project.slug] ?? { total: 0, week: 0 } : undefined}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Project Card ────────────────────────────────────────────────────── */

/**
 * One place earlier or later. Left and right where cards run in rows; on a
 * phone, one card to a row, the same arrows point up and down.
 */
function MoveButton({ id, dir, title, disabled, onClick }: {
  id: string
  dir: MoveDir
  title: string
  disabled: boolean
  onClick: () => void
}) {
  const say = useSay()
  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'earlier' ? say(`Move ${title} earlier`, `Раньше: ${title}`) : say(`Move ${title} later`, `Позже: ${title}`)}
      title={dir === 'earlier' ? say('Move earlier', 'Раньше') : say('Move later', 'Позже')}
      className={cx('grid h-9 w-9 place-items-center rounded-[10px] text-adm-soft hover:bg-adm-ink/[0.06] hover:text-adm-ink disabled:pointer-events-none disabled:opacity-30', PRESS)}
    >
      <Icon name={dir === 'earlier' ? 'caret-left' : 'caret-right'} size={14} className="rotate-90 sm:rotate-0" />
    </button>
  )
}

function ProjectCard({
  project,
  draggable,
  place,
  views,
  onDelete,
}: {
  project: Project
  draggable: boolean
  /** Its place in the whole list and the arrows that change it; absent while the list is filtered. */
  place?: { position: number; count: number; onMove: (dir: MoveDir) => void }
  views?: Views
  onDelete: (id: string, title: string) => void
}) {
  const say = useSay()
  const { locale } = useAdminLang()
  const controls = useDragControls()
  const reduceMotion = useReducedMotion()
  // views is undefined until the counts come in, or when they could not.
  const total    = views?.total ?? 0
  const week     = views?.week  ?? 0
  const accent   = project.accentColor || '#C8FF47'
  const isDraft  = project.status === 'draft'

  const categoryLabels = project.categories.map(
    (c) => say(CATEGORY_LABELS[c] ?? c, CATEGORY_LABELS_RU[c] ?? c),
  )
  const firstCategory = categoryLabels[0] ?? '—'
  const moreCategories = categoryLabels.slice(1)

  const Card = (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-adm-lg bg-adm-card p-1 transition-shadow duration-200 ease-out fine-hover:shadow-adm">
      <Link
        href={`/admin/edit/${project.id}`}
        aria-label={say(`Edit ${project.title}`, `Изменить: ${project.title}`)}
        className="relative block aspect-[16/9] overflow-hidden rounded-[18px] bg-adm-ink/[0.06]"
        style={{ backgroundColor: `${accent}1A` }}
      >
        {project.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.coverImage}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[44px] font-extralight text-adm-dim" aria-hidden="true">
            {project.title.slice(0, 2).toUpperCase()}
          </span>
        )}

        <span className="absolute right-2 top-2 flex items-center gap-1">
          {isDraft && <span className="rounded-[10px] bg-adm-pill px-2.5 py-1 text-[12px] text-adm-yellow-ink">{say('Draft', 'Черновик')}</span>}
          {project.featured && (
            <span role="img" aria-label={say('Shown on the home page', 'Показан на главной')} title={say('Shown on the home page', 'Показан на главной')} className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-adm-pill text-adm-ink">
              <Icon name="star" size={14} />
            </span>
          )}
        </span>

        <span
          className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-[10px] bg-adm-pill px-2.5 py-1 text-[12px] tabular-nums text-adm-ink"
          title={views
            ? say(`All-time views: ${total.toLocaleString(locale)} · last 7 days: +${week.toLocaleString(locale)}`, `Просмотров всего: ${total.toLocaleString(locale)} · за 7 дней: +${week.toLocaleString(locale)}`)
            : say('View counts not loaded', 'Просмотры не загрузились')}
        >
          <Icon name="eye" size={13} />
          {views ? total.toLocaleString(locale) : '—'}
          {week > 0 && <span className="flex items-center gap-1 text-adm-green-ink"><Triangle up />{week}</span>}
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-3 pb-1 pt-3">
        <h3 className="truncate text-[17px] font-light text-adm-ink">{project.title}</h3>
        <p className="mt-0.5 truncate text-[13px] text-adm-dim" title={categoryLabels.join(', ')}>
          {[project.client, firstCategory + (moreCategories.length ? ` +${moreCategories.length}` : ''), project.year].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className="flex items-center px-1 pb-1">
        {draggable && <Handle onPointerDown={(e) => { e.preventDefault(); controls.start(e) }} aria-label={say(`Drag ${project.title} to reorder`, `Перетащить: ${project.title}`)} className="!h-9 !w-7" />}
        {place && (
          <div role="group" aria-label={say(`Place of ${project.title}`, `Место: ${project.title}`)} className="flex items-center">
            <MoveButton
              id={`move-earlier-${project.id}`}
              dir="earlier"
              title={project.title}
              disabled={place.position === 1}
              onClick={() => place.onMove('earlier')}
            />
            <span className="min-w-[2ch] text-center text-[12px] tabular-nums text-adm-dim" title={say(`Place ${place.position} of ${place.count}`, `Место ${place.position} из ${place.count}`)}>
              {place.position}
            </span>
            <MoveButton
              id={`move-later-${project.id}`}
              dir="later"
              title={project.title}
              disabled={place.position === place.count}
              onClick={() => place.onMove('later')}
            />
          </div>
        )}
        <span className="ml-auto flex">
          <a
            href={`/portfolio/${project.slug}${isDraft ? '/preview' : ''}`}
            target="_blank"
            rel="noopener noreferrer"
            className={button('quiet', '!h-9 !w-9 !px-0')}
            aria-label={say(`Preview ${project.title}`, `Открыть: ${project.title}`)}
            title={isDraft ? say('Open the draft in a new tab: only you can see it', 'Открыть черновик в новой вкладке: видите его только вы') : say('Open on the site in a new tab', 'Открыть на сайте в новой вкладке')}
          >
            <Icon name="eye" size={16} />
          </a>
          <Link href={`/admin/projects/${project.id}/press-kit`} className={button('quiet', '!h-9 !w-9 !px-0')} aria-label={say(`Promote ${project.title}`, `Продвижение: ${project.title}`)} title={say('Captions and links to share', 'Подписи и ссылки, чтобы поделиться')}>
            <Icon name="megaphone" size={16} />
          </Link>
          <Link href={`/admin/edit/${project.id}`} className={button('quiet', '!h-9 !w-9 !px-0')} aria-label={say(`Edit project ${project.title}`, `Изменить проект: ${project.title}`)} title={say('Edit project', 'Изменить проект')}>
            <Icon name="note-pencil" size={16} />
          </Link>
          <IconButton icon="trash" label={say(`Delete ${project.title}`, `Удалить: ${project.title}`)} hint={say('Delete project', 'Удалить проект')} onClick={() => onDelete(project.id, project.title)} className="!h-9 !w-9" />
        </span>
      </div>
    </article>
  )

  if (!draggable) return Card

  return (
    <Reorder.Item
      value={project}
      dragListener={false}
      dragControls={controls}
      as="div"
      whileDrag={LIFTED}
      // A card moved by its arrows slides to its new place; with reduced motion it is simply there.
      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
    >
      {Card}
    </Reorder.Item>
  )
}
