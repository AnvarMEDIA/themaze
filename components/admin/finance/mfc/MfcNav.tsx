'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { send } from '../access'
import { useFinanceLang, LangToggle } from '../lang'
import { LoadError } from '../LoadError'
import { TabStrip } from '../TabStrip'
import { Button, Glyph, Icon, IconButton, PRESS, Page } from './ui'

const TABS = [
  { href: '/admin/mfc',            key: 'mfc.tabDash',     icon: 'squares-four' },
  { href: '/admin/mfc/expenses',   key: 'mfc.tabList',     icon: 'receipt' },
  { href: '/admin/mfc/categories', key: 'mfc.tabCats',     icon: 'tag' },
  { href: '/admin/mfc/telegram',   key: 'mfc.tabTelegram', icon: 'telegram-logo' },
] as const

/* ── adding, from anywhere ──────────────────────────────────────────────── */

const Adding = createContext<{ add: () => void; offer: (open: () => void) => () => void }>({ add: () => {}, offer: () => () => {} })

/**
 * The + in the bottom bar belongs to the section, the entry sheet to a screen
 * with the figures it needs. A screen that has one offers it; from any other
 * the + goes to the overview and opens it there.
 */
export function MfcAdding({ children }: { children: ReactNode }) {
  const router = useRouter()
  const open = useRef<(() => void) | null>(null)
  const asked = useRef(false)
  const offer = useCallback((f: () => void) => {
    open.current = f
    if (asked.current) { asked.current = false; f() }
    return () => { if (open.current === f) open.current = null }
  }, [])
  const add = useCallback(() => {
    if (open.current) { open.current(); return }
    asked.current = true
    router.push('/admin/mfc')
  }, [router])
  const [value] = useState({ add, offer })
  return <Adding.Provider value={value}>{children}</Adding.Provider>
}

/** `open` has to be the same function from render to render. */
export function useAdding(open: () => void) {
  const { offer } = useContext(Adding)
  useEffect(() => offer(open), [offer, open])
}

/* ── the bars ───────────────────────────────────────────────────────────── */

/**
 * The lock closes Finance too: the vault behind it is the same one, and that is
 * the honest thing for a button that says "lock" to do.
 */
function LockButton({ worded = false }: { worded?: boolean }) {
  const router = useRouter()
  const { t } = useFinanceLang()
  const [locking, setLocking] = useState(false)

  const lock = async () => {
    setLocking(true)
    const res = await send('/api/finance/lock', { method: 'POST' })
    // Never say "locked" over an area that is still open.
    if (!res.ok) { toast.error(t('toast.lockFail')); setLocking(false); return }
    toast.success(t('toast.locked'))
    router.push('/admin/finance/unlock')
    router.refresh()
  }

  return worded
    ? <Button look="quiet" onClick={lock} disabled={locking} title={t('nav.lockTitle')} className="px-3 text-[13px]"><Icon name="lock-simple" />{t('nav.lock')}</Button>
    : <IconButton icon="lock-simple" label={t('nav.lock')} hint={t('nav.lockTitle')} onClick={lock} disabled={locking} />
}

/**
 * Two bars, one at a time. From 640px up the tabs are at the top, under the
 * admin's own header. On a phone they are at the bottom, where the thumb is,
 * with the + between them: four words and two buttons never did fit in one
 * line at the top, and the last tab was always cut.
 *
 * `mfc-add-bar` lifts the messages above the bar (globals.css).
 */
export function MfcNav() {
  const pathname = usePathname()
  const { t } = useFinanceLang()
  const { add } = useContext(Adding)

  const tab = ({ href, key, icon }: (typeof TABS)[number]) => {
    const on = href === '/admin/mfc' ? pathname === href : pathname.startsWith(href)
    return (
      <Link
        key={href}
        href={href}
        aria-current={on ? 'page' : undefined}
        className={`flex min-w-0 flex-col items-center justify-center gap-1 ${PRESS} ${on ? 'text-mfc-lime' : 'text-mfc-dim'}`}
      >
        <Icon name={`${icon}-${on ? 'fill' : 'regular'}`} size={23} />
        <span className="max-w-full truncate px-0.5 text-[11px] font-medium leading-none">{t(key)}</span>
      </Link>
    )
  }

  return (
    <>
      <div className="sticky top-14 z-30 hidden border-b border-mfc-line bg-mfc-page/85 backdrop-blur sm:block lg:top-0">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1 px-4 lg:px-6">
          <span className="mr-4 flex shrink-0 items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-mfc-lime text-mfc-black"><Glyph name="piggy-bank" size={19} /></span>
            <span className="text-[14px] font-semibold tracking-tight text-mfc-ink">{t('nav.mfc')}</span>
          </span>
          <TabStrip tabs={TABS} />
          <div className="ml-auto flex shrink-0 items-center gap-2 pl-1.5">
            <LangToggle />
            <LockButton worded />
          </div>
        </div>
      </div>

      <nav
        aria-label={t('nav.mfc')}
        className="mfc-add-bar fixed inset-x-0 bottom-0 z-30 border-t border-mfc-line bg-mfc-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        <div className="grid h-16 grid-cols-5 px-1">
          {TABS.slice(0, 2).map(tab)}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={add}
              aria-label={t('mfc.add')}
              className={`flex h-12 w-14 items-center justify-center rounded-[18px] bg-mfc-lime text-mfc-black ${PRESS}`}
            >
              <Icon name="plus" size={22} />
            </button>
          </div>
          {TABS.slice(2).map(tab)}
        </div>
      </nav>
    </>
  )
}

/** A screen's name and what can be done on it. The language and the lock are here on a phone. */
export function PageHead({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold leading-tight tracking-tight text-mfc-ink sm:text-[26px]">{title}</h1>
        {sub && <p className="mt-1 text-[13px] leading-snug text-mfc-dim sm:text-[14px]">{sub}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <div className="-mr-2 flex items-center sm:hidden"><LangToggle compact /><LockButton /></div>
        {action}
      </div>
    </div>
  )
}

/**
 * A screen whose figures are still coming, in the shape they will have, or did
 * not come. Its name, the language and the lock are there either way.
 */
export function Waiting({ title, width, blocks, onRetry }: {
  title: string
  width?: number
  /** Heights of what is coming. */
  blocks: string[]
  /** Only when it failed. */
  onRetry?: () => void
}) {
  return (
    <Page width={width}>
      <PageHead title={title} />
      {onRetry
        ? <LoadError onRetry={onRetry} />
        : blocks.map((h, n) => <div key={n} className={`mb-4 rounded-mfc-card border border-mfc-line bg-mfc-card animate-pulse ${h}`} />)}
    </Page>
  )
}

/** In the header on a desktop; on a phone the + of the bottom bar does it. */
export function AddButton({ onClick }: { onClick: () => void }) {
  const { t } = useFinanceLang()
  return (
    <Button onClick={onClick} className="max-sm:hidden"><Icon name="plus" />{t('mfc.addShort')}</Button>
  )
}
