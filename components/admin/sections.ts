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
  {
    name: ['SEO', 'SEO'],
    items: [
      { href: '/login/seo', label: ['Site check', 'Проверка'], icon: 'list-magnifying-glass' },
      { href: '/login/seo/pages', label: ['Titles', 'Заголовки'], icon: 'browsers' },
      { href: '/login/seo/answers', label: ['Answers', 'Ответы'], icon: 'question' },
      { href: '/login/seo/ai', label: ['Assistants', 'Нейросети'], icon: 'sparkle' },
      { href: '/login/seo/code', label: ['Head & Body', 'Head и Body'], icon: 'code' },
    ],
  },
  // Personal spending (MFC) is not a tab of Finance: the studio's books and one
  // person's expenses are different subjects, and it is opened several times a day.
  { name: ['Finance', 'Финансы'], items: [{ href: '/login/finance', label: ['Finance', 'Финансы'], icon: 'vault' }], own: true },
  { name: ['MFC', 'MFC'], items: [{ href: '/login/mfc', label: ['MFC', 'MFC'], icon: 'piggy-bank' }], own: true },
  { name: ['Settings', 'Настройки'], items: [{ href: '/login/settings', label: ['Settings', 'Настройки'], icon: 'gear-six' }] },
]

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
const HREFS = SECTIONS.flatMap((g) => g.items.map((s) => s.href))

/**
 * `/login` is the front page of the panel, not the beginning of every address;
 * and /login/seo/pages is its own section, not a part of /login/seo.
 */
export const inSection = (pathname: string, href: string) =>
  href === '/login' ? pathname === '/login' : under(pathname, href) && !HREFS.some((h) => h.length > href.length && under(pathname, h))
