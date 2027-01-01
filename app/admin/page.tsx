'use client'

import { CATEGORY_LABELS, CATEGORY_LABELS_RU } from '@/lib/utils'
import { useSay } from '@/components/admin/lang'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import type { Project } from '@/lib/types'
import type { Partner } from '@/lib/partners'
import type { Inquiry } from '@/lib/inquiries'
import { tone } from '@/lib/admin/theme'
import { ReportStatus } from '@/components/admin/ReportStatus'
import { Icon, Insight, PRESS, Panel, PanelHead, TILE, TILES, Triangle, button } from '@/components/admin/ui'

export default function AdminDashboard() {
  const say = useSay()
  const [projects,   setProjects]   = useState<Project[]>([])
  const [partners,   setPartners]   = useState<Partner[]>([])
  const [inquiries,  setInquiries]  = useState<Inquiry[]>([])
  const [loading,    setLoading]    = useState(true)

  const load = useCallback(async () => {
    try {
      const [pRes, partRes, inqRes] = await Promise.all([
        fetch('/api/portfolio',  { cache: 'no-store' }),
        fetch('/api/partners',   { cache: 'no-store' }),
        fetch('/api/inquiries',  { cache: 'no-store' }),
      ])
      const [pData, partData, inqData] = await Promise.all([pRes.json(), partRes.json(), inqRes.json()])
      setProjects(pData)
      setPartners(partData)
      setInquiries(Array.isArray(inqData) ? inqData : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const featured    = projects.filter((p) => p.featured).length
  const unreadCount = inquiries.filter((i) => !i.read).length
  const recentProjects = [...projects]
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    .slice(0, 5)

  const stats = [
    { title: say('Projects', 'Проекты'), text: say('In the portfolio', 'В портфолио'), value: projects.length, href: '/admin/projects', glow: 'green' },
    { title: say('Featured', 'На главной'), text: say('Shown on the front page', 'Показаны на главной странице'), value: featured, href: '/admin/projects', glow: 'yellow' },
    { title: say('Partners', 'Партнёры'), text: say('Logos on the site', 'Логотипы на сайте'), value: partners.length, href: '/admin/partners', glow: 'blue' },
    { title: say('New inquiries', 'Новые заявки'), text: say('Not read yet', 'Ещё не прочитаны'), value: unreadCount, href: '/admin/inquiries', glow: 'red' },
  ] as const

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-4 sm:px-4 sm:py-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{say('Dashboard', 'Главная')}</h1>
          <p className="mt-1 text-[13px] text-adm-dim">{say('What is happening on the site.', 'Что сейчас происходит на сайте.')}</p>
        </div>
        <Link href="/admin/projects/new" className={button('main')}><Icon name="plus" size={15} />{say('New project', 'Новый проект')}</Link>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
        <Panel flush className="p-1 lg:col-span-12">
          <div className={`${TILES} grid-cols-2 lg:grid-cols-4`}>
            {stats.map(({ value, ...s }) => (
              <Insight key={s.title} {...s} value={loading ? '–' : String(value)} mark={s.glow === 'red' && value > 0 ? <Triangle up good={false} /> : undefined} />
            ))}
          </div>
        </Panel>

        <div className="min-w-0 lg:col-span-12"><ReportStatus /></div>

        {/* Recent projects */}
        <Panel flush className="p-1 lg:col-span-8">
          <PanelHead className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4" title={say('Recent projects', 'Последние проекты')} action={<Link href="/admin/projects" className={button('pill', 'text-[13px]')}>{say('View all', 'Все')}</Link>} />
          {loading ? (
            <div className="space-y-[3px]">
              {[...Array(5)].map((_, i) => <div key={i} className="h-[60px] animate-pulse rounded-adm bg-adm-card" />)}
            </div>
          ) : recentProjects.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-[14px] text-adm-dim">{say('No projects yet.', 'Проектов пока нет.')}</p>
              <Link href="/admin/projects/new" className={button('calm', 'mt-4')}>{say('Add your first project', 'Добавить первый')}</Link>
            </div>
          ) : (
            <ul className="space-y-[3px]">
              {recentProjects.map((project) => (
                <li key={project.id}>
                  <Link href={`/admin/edit/${project.id}`} className={`${TILE} group flex min-h-[60px] items-center gap-3.5 px-4 py-2.5 transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]`}>
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-adm-ink/15" style={{ background: project.accentColor ?? tone('step3') }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-adm-ink">{project.title}</span>
                      <span className="block truncate text-[12px] text-adm-dim">{project.client} · {project.year}</span>
                    </span>
                    <span className="hidden max-w-[40%] truncate text-[12px] text-adm-dim sm:block">{project.categories.map((c) => say(CATEGORY_LABELS[c] ?? c, CATEGORY_LABELS_RU[c] ?? c)).join(', ')}</span>
                    {project.featured && <span title={say('Featured', 'На главной')}><Icon name="star" size={14} /><span className="sr-only">{say('Featured', 'На главной')}</span></span>}
                    <Icon name="arrow-up-right" size={14} className="text-adm-soft" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="min-w-0 space-y-2 lg:col-span-4">
          <Panel flush className="p-1">
            <PanelHead className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4" title={say('Quick actions', 'Быстрые действия')} />
            <div className={`${TILES} grid-cols-2`}>
              {([
                { href: '/admin/inquiries', label: say('View inquiries', 'Посмотреть заявки'), icon: 'envelope-simple' },
                { href: '/admin/partners', label: say('Manage partners', 'Изменить партнёров'), icon: 'handshake' },
                { href: '/admin/stats', label: say('Statistics', 'Статистика'), icon: 'chart-bar' },
                { href: '/admin/settings', label: say('Site settings', 'Настройки сайта'), icon: 'gear-six' },
              ] as const).map((action) => (
                <Link key={action.href} href={action.href} className={`${TILE} flex min-h-[88px] flex-col justify-between p-4 text-[14px] text-adm-ink hover:bg-adm-pill ${PRESS}`}>
                  <Icon name={action.icon} size={19} />
                  {action.label}
                </Link>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHead className="mb-3" title={say('Partners', 'Партнёры')} action={<Link href="/admin/partners" className={button('pill', 'text-[13px]')}>{say('Manage', 'Изменить')}</Link>} />
            {loading ? <div className="h-16 animate-pulse rounded-adm bg-adm-card" /> : partners.length === 0 ? (
              <p className="py-4 text-[13px] text-adm-dim">{say('No partners added yet.', 'Партнёров пока нет.')}</p>
            ) : (
              <p className="flex flex-wrap gap-1">
                {partners.slice(0, 8).map((p) => <span key={p.id} className="rounded-[10px] bg-adm-card px-2.5 py-1.5 text-[13px] text-adm-ink">{p.name}</span>)}
                {partners.length > 8 && <span className="px-2 py-1.5 text-[13px] text-adm-dim">+{partners.length - 8} {say('more', 'ещё')}</span>}
              </p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
