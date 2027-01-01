import type { Two } from '@/lib/admin/lang'
import type { IconName } from './ui'

/** The sections of the panel, in the order of the menu. One list for the bar at the top, the row under it and the menu. */
export interface Section { href: string; label: Two; icon: IconName }
export interface SectionGroup { name: Two; items: readonly Section[]; /** Has a row of tabs of its own. */ own?: boolean }

export const SECTIONS: readonly SectionGroup[] = [
  {
    name: ['Overview', 'Обзор'],
    items: [
      { href: '/login', label: ['Dashboard', 'Главная'], icon: 'squares-four' },
      { href: '/login/stats', label: ['Statistics', 'Статистика'], icon: 'chart-bar' },
    ],
  },
  {
    name: ['Content', 'Контент'],
    items: [
      { href: '/login/projects', label: ['Projects', 'Проекты'], icon: 'briefcase' },
      { href: '/login/services', label: ['Services', 'Услуги'], icon: 'image' },
      { href: '/login/partners', label: ['Partners', 'Партнёры'], icon: 'handshake' },
      { href: '/login/map', label: ['World map', 'Карта мира'], icon: 'globe-hemisphere-west' },
      { href: '/login/numbers', label: ['Numbers', 'Цифры'], icon: 'hash' },
      { href: '/login/team', label: ['Team', 'Команда'], icon: 'users-three' },
      { href: '/login/testimonials', label: ['Testimonials', 'Отзывы'], icon: 'quotes' },
      { href: '/login/insights', label: ['Insights', 'Статьи'], icon: 'article' },
    ],
  },
  {
    name: ['Inbox', 'Входящие'],
    items: [
      { href: '/login/inquiries', label: ['Inquiries', 'Заявки'], icon: 'envelope-simple' },
      { href: '/login/briefs', label: ['Briefs', 'Брифы'], icon: 'clipboard-text' },
      { href: '/login/internship', label: ['Internship', 'Стажировка'], icon: 'student' },
    ],
  },
  // Personal spending (MFC) is not a tab of Finance: the studio's books and one
  // person's expenses are different subjects, and it is opened several times a day.
  { name: ['Finance', 'Финансы'], items: [{ href: '/login/finance', label: ['Finance', 'Финансы'], icon: 'vault' }], own: true },
  { name: ['MFC', 'MFC'], items: [{ href: '/login/mfc', label: ['MFC', 'MFC'], icon: 'piggy-bank' }], own: true },
  { name: ['Settings', 'Настройки'], items: [{ href: '/login/settings', label: ['Settings', 'Настройки'], icon: 'gear-six' }] },
]

/** `/login` is the front page of the panel, not the beginning of every address. */
export const inSection = (pathname: string, href: string) =>
  href === '/login' ? pathname === '/login' : pathname === href || pathname.startsWith(`${href}/`)
