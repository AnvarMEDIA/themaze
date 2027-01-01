import type { Two } from '@/lib/admin/lang'
import type { IconName } from './ui'

/** The sections of the panel, in the order of the menu. One list for the bar at the top, the row under it and the menu. */
export interface Section { href: string; label: Two; icon: IconName }
export interface SectionGroup { name: Two; items: readonly Section[]; /** Has a row of tabs of its own. */ own?: boolean }

export const SECTIONS: readonly SectionGroup[] = [
  {
    name: ['Overview', 'Обзор'],
    items: [
      { href: '/admin', label: ['Dashboard', 'Главная'], icon: 'squares-four' },
      { href: '/admin/stats', label: ['Statistics', 'Статистика'], icon: 'chart-bar' },
    ],
  },
  {
    name: ['Content', 'Контент'],
    items: [
      { href: '/admin/projects', label: ['Projects', 'Проекты'], icon: 'briefcase' },
      { href: '/admin/services', label: ['Services', 'Услуги'], icon: 'image' },
      { href: '/admin/partners', label: ['Partners', 'Партнёры'], icon: 'handshake' },
      { href: '/admin/map', label: ['World map', 'Карта мира'], icon: 'globe-hemisphere-west' },
      { href: '/admin/numbers', label: ['Numbers', 'Цифры'], icon: 'hash' },
      { href: '/admin/team', label: ['Team', 'Команда'], icon: 'users-three' },
      { href: '/admin/testimonials', label: ['Testimonials', 'Отзывы'], icon: 'quotes' },
      { href: '/admin/insights', label: ['Insights', 'Статьи'], icon: 'article' },
    ],
  },
  {
    name: ['Inbox', 'Входящие'],
    items: [
      { href: '/admin/inquiries', label: ['Inquiries', 'Заявки'], icon: 'envelope-simple' },
      { href: '/admin/briefs', label: ['Briefs', 'Брифы'], icon: 'clipboard-text' },
      { href: '/admin/internship', label: ['Internship', 'Стажировка'], icon: 'student' },
    ],
  },
  // Personal spending (MFC) is not a tab of Finance: the studio's books and one
  // person's expenses are different subjects, and it is opened several times a day.
  { name: ['Finance', 'Финансы'], items: [{ href: '/admin/finance', label: ['Finance', 'Финансы'], icon: 'vault' }], own: true },
  { name: ['MFC', 'MFC'], items: [{ href: '/admin/mfc', label: ['MFC', 'MFC'], icon: 'piggy-bank' }], own: true },
  { name: ['Settings', 'Настройки'], items: [{ href: '/admin/settings', label: ['Settings', 'Настройки'], icon: 'gear-six' }] },
]

/** `/admin` is the front page of the panel, not the beginning of every address. */
export const inSection = (pathname: string, href: string) =>
  href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`)
