'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ScrollStrip } from './ScrollStrip'
import { SECTIONS, inSection } from './sections'
import { LangSwitch, useSay } from './lang'
import { ThemeSwitch } from './theme'
import { Icon, IconButton, PRESS, button, cx, segment } from './ui'

const SignedIn = createContext(false)
/** Whether there was a session when the page was loaded. */
export const useSignedIn = () => useContext(SignedIn)

/** The studio's mark: a star in the one bright colour. */
export function Star({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0 text-adm-red">
      <path d="M16 2.5c1.6 7.7 3.8 11 13.5 13.5C19.8 18.5 17.6 21.8 16 29.5 14.4 21.8 12.2 18.5 2.5 16 12.2 13.5 14.4 10.2 16 2.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The bar at the top and everything under it. On a wide screen the groups of
 * sections are in the bar, and the sections of the group in a row under it. On
 * a phone the same list opens from the button with four squares, which is there
 * on a desktop too: it has every section at once and a search over them.
 */
export function AdminShell({ signedIn, children }: { signedIn: boolean; children: React.ReactNode }) {
  const pathname = usePathname()
  const say = useSay()
  const [menu, setMenu] = useState(false)
  useEffect(() => { setMenu(false) }, [pathname])

  // Standing alone, without the bar: somebody who is not in yet has nowhere to go.
  if (!signedIn || pathname === '/login/finance/unlock') return <>{children}</>

  const group = SECTIONS.find((g) => g.items.some((s) => inSection(pathname, s.href)))

  return (
    <SignedIn.Provider value>
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 flex h-16 items-center gap-2 bg-adm-page/90 px-3 backdrop-blur sm:px-4">
        <Link href="/login" className={cx('flex h-11 items-center gap-2.5 rounded-adm-sm pl-1 pr-2 sm:pr-3', PRESS)}>
          <Star />
          <span className="text-[17px] font-light tracking-[-0.01em] text-adm-ink">MAZE <span className="text-adm-dim max-sm:hidden">Admin</span></span>
        </Link>

        <nav aria-label={say('Sections', 'Разделы')} className="mx-auto hidden items-center gap-1 lg:flex">
          {SECTIONS.map((g) => (
            <Link key={g.items[0].href} href={g.items[0].href} aria-current={g === group ? 'page' : undefined} className={segment(g === group, 'xl:px-5')}>
              {say(...g.name)}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <LangSwitch />
          <ThemeSwitch />
          <button
            type="button"
            onClick={() => setMenu(true)}
            aria-label={say('All sections', 'Все разделы')}
            aria-haspopup="dialog"
            aria-expanded={menu}
            title={say('All sections', 'Все разделы')}
            className={cx('flex h-10 w-10 items-center justify-center rounded-adm-sm bg-adm-pill text-adm-ink hover:bg-adm-card', PRESS)}
          >
            <Icon name="squares-four" size={19} />
          </button>
        </div>
      </header>

      {group && !group.own && group.items.length > 1 && (
        <ScrollStrip as="nav" aria-label={say(...group.name)} current={pathname} className="mx-auto max-w-[1400px] gap-1 px-4 pb-2 max-sm:hidden">
          {group.items.map((s) => {
            const on = inSection(pathname, s.href)
            return (
              <Link key={s.href} href={s.href} aria-current={on ? 'page' : undefined} className={segment(on, on ? undefined : 'bg-adm-panel/60')}>
                <Icon name={s.icon} size={15} className="text-adm-ink" />{say(...s.label)}
              </Link>
            )
          })}
        </ScrollStrip>
      )}

      {menu && <Menu pathname={pathname} onClose={() => setMenu(false)} />}

      {/* min-w-0 and overflow-x-clip: content wider than the screen must not
          widen it, and `clip` makes no scroll container, so sticky still works. */}
      <main className="min-w-0 overflow-x-clip">{children}</main>
    </div>
    </SignedIn.Provider>
  )
}

/** Every section as a tile, with a search over the names. Enter opens the first. */
function Menu({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const router = useRouter()
  const say = useSay()
  const [find, setFind] = useState('')
  const [leaving, setLeaving] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    // A phone would open its keyboard over the tiles.
    if (window.matchMedia('(pointer: fine)').matches) field.current?.focus()
    else box.current?.focus()
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !box.current) return
      const all = [...box.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input')]
      const edge = e.shiftKey ? all[0] : all[all.length - 1]
      if (document.activeElement === edge || document.activeElement === box.current) {
        e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; back?.focus?.() }
  }, [onClose])

  const words = find.trim().toLowerCase()
  const groups = SECTIONS.map((g) => ({ ...g, items: g.items.filter((s) => `${s.label} ${g.name}`.toLowerCase().includes(words)) })).filter((g) => g.items.length)

  const logout = async () => {
    setLeaving(true)
    try { await fetch('/api/auth/logout', { method: 'POST' }) } catch { toast.error(say('No connection. You are still signed in.', 'Нет связи. Вы всё ещё в админке.')); setLeaving(false); return }
    toast.success(say('Logged out', 'Вы вышли'))
    window.location.href = '/login'
  }

  return (
    <div className="fixed inset-0 z-[90] flex justify-end p-2 sm:p-3">
      <div className="fin-fade fixed inset-0 bg-adm-shade/30" onClick={onClose} aria-hidden="true" />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={say('All sections', 'Все разделы')} className="adm-menu adm-glow relative flex max-h-full w-full flex-col self-start overflow-hidden rounded-adm-lg bg-adm-panel shadow-adm-lg outline-none sm:max-w-[460px]">
        <div className="flex shrink-0 items-center gap-2 p-3">
          <form
            role="search"
            className="relative flex-1"
            onSubmit={(e) => { e.preventDefault(); const to = groups[0]?.items[0]; if (to) { router.push(to.href); onClose() } }}
          >
            <Icon name="magnifying-glass" size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-adm-dim" />
            <input
              ref={field}
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder={say('Search', 'Поиск')}
              aria-label={say('Find a section', 'Найти раздел')}
              className="h-11 w-full rounded-adm-sm border border-transparent bg-adm-card pl-10 pr-3 text-[16px] text-adm-ink placeholder:text-adm-dim focus:border-adm-ink/40 focus:outline-none sm:text-[14px]"
            />
          </form>
          <IconButton icon="x" label={say('Close', 'Закрыть')} onClick={onClose} />
        </div>

        <nav aria-label={say('All sections', 'Все разделы')} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-3">
          {groups.length === 0 && <p className="px-2 py-8 text-center text-[14px] text-adm-dim">{say('Nothing by that name', 'Такого раздела нет')}</p>}
          {/* Finance, MFC and Settings are one section each: together, without a name over them. */}
          {[...groups.filter((g) => g.items.length > 1), { name: null, items: groups.filter((g) => g.items.length === 1).flatMap((g) => g.items) }].filter((g) => g.items.length).map((g) => (
            <div key={g.items[0].href}>
              {g.name && <p className="px-2 pb-1.5 text-[12px] text-adm-dim">{say(...g.name)}</p>}
              <div className="grid grid-cols-2 gap-[3px]">
                {g.items.map((s) => {
                  const on = inSection(pathname, s.href)
                  return (
                    <Link
                      key={s.href}
                      href={s.href}
                      onClick={onClose}
                      aria-current={on ? 'page' : undefined}
                      className={cx('flex min-h-[52px] items-center gap-3 rounded-adm px-4 text-[14px]', PRESS, on ? 'bg-adm-ink text-adm-page' : 'bg-adm-card text-adm-ink hover:bg-adm-pill')}
                    >
                      <Icon name={s.icon} size={17} />{say(...s.label)}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 p-3 pt-0">
          <a href="/" target="_blank" rel="noopener" className={button('calm', 'flex-1')}>{say('View site', 'Открыть сайт')}<Icon name="arrow-up-right" size={14} /></a>
          <button type="button" onClick={logout} disabled={leaving} className={button('calm', 'flex-1')}>{say('Log out', 'Выйти')}<Icon name="sign-out" size={15} /></button>
        </div>
        <p className="shrink-0 px-5 pb-4 text-[12px] text-adm-dim max-lg:hidden">
          <kbd className="mr-1 rounded-[6px] bg-adm-card px-1.5 py-0.5 font-mono text-adm-ink">?</kbd> {say('shows the shortcuts', 'покажет горячие клавиши')}
        </p>
      </div>
    </div>
  )
}
