'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { send } from './access'
import { useFinanceLang, LangToggle } from './lang'
import { TabStrip } from './TabStrip'
import { inArchive, useBooks } from './useBooks'

const TABS = [
  { path: '',              key: 'nav.dashboard' },
  { path: '/calendar',     key: 'nav.calendar' },
  { path: '/transactions', key: 'nav.transactions' },
  { path: '/projects',     key: 'nav.projects' },
  { path: '/clients',      key: 'nav.clients' },
  { path: '/recurring',    key: 'nav.recurring' },
  { path: '/reports',      key: 'nav.reports' },
  // Personal spending (MFC) used to sit here. It is a section of its own now,
  // in the sidebar next to Finance: a different subject from everything on
  // this strip, and one reached often enough not to be two rows deep.
  { path: '/settings',     key: 'nav.settings' },
]

export function FinanceNav() {
  const pathname = usePathname()
  const router = useRouter()
  const { t } = useFinanceLang()
  const { archived, href } = useBooks()
  const [locking, setLocking] = useState(false)

  // The unlock screen renders without the nav (user isn't in yet).
  if (pathname.startsWith('/admin/finance/unlock')) return null

  const lock = async () => {
    setLocking(true)
    const res = await send('/api/finance/lock', { method: 'POST' })
    // Never say "locked" over an area that is still open.
    if (!res.ok) { toast.error(t('toast.lockFail')); setLocking(false); return }
    toast.success(t('toast.locked'))
    router.push('/admin/finance/unlock')
    router.refresh()
  }

  return (
    <div className="sticky top-14 lg:top-0 z-30 bg-[#080808]/85 backdrop-blur border-b border-[#1A1A1A]">
      <div className="flex items-center gap-1 px-4 lg:px-6 h-14 max-w-[1400px] mx-auto">
        {/* Not on a phone: there every pixel is a tab's, and the menu says where you are. */}
        <div className="hidden sm:flex items-center gap-2 mr-4 flex-shrink-0">
          <span className="w-6 h-6 flex items-center justify-center rounded-md bg-[#C8FF47]/12 text-[#C8FF47]">
            <IconVault size={14} />
          </span>
          <span className="text-[13px] font-semibold text-white tracking-tight">{t('nav.finance')}</span>
        </div>

        <TabStrip tabs={TABS.filter((tab) => !archived || inArchive(tab.path)).map(({ path, key }) => ({ href: href(path), key }))} />

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 flex-shrink-0 pl-1.5">
          <LangToggle compact />
          <button
            onClick={lock}
            disabled={locking}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#888] hover:text-[#C8FF47] hover:bg-[#161616] transition-colors active:scale-[0.97] disabled:opacity-50"
            title={t('nav.lockTitle')}
          >
            <IconLock size={14} />
            {/* The word gives way to the tabs until all of them fit. */}
            <span className="hidden min-[1360px]:inline">{t('nav.lock')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

function IconVault({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <rect x="1.5" y="2.5" width="13" height="11" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="8" r="2.4" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 5.6V4M8 12v-1.6M10.4 8H12M4 8h1.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function IconLock({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <rect x="3" y="7" width="10" height="7" rx="1.8" stroke="currentColor" strokeWidth="1.4" />
      <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
