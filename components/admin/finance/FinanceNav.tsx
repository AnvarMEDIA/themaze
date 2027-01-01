'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { send } from './access'
import { useFinanceLang } from './lang'
import { IconButton } from '../ui'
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
  // in the menu next to Finance: a different subject from everything on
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
  if (pathname.startsWith('/login/finance/unlock')) return null

  const lock = async () => {
    setLocking(true)
    const res = await send('/api/finance/lock', { method: 'POST' })
    // Never say "locked" over an area that is still open.
    if (!res.ok) { toast.error(t('toast.lockFail')); setLocking(false); return }
    toast.success(t('toast.locked'))
    router.push('/login/finance/unlock')
    router.refresh()
  }

  return (
    <div className="sticky top-16 z-30 bg-adm-page/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1 px-3 sm:px-4">
        <TabStrip tabs={TABS.filter((tab) => !archived || inArchive(tab.path)).map(({ path, key }) => ({ href: href(path), key }))} />

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 flex-shrink-0 pl-1.5">
          <IconButton icon="lock-simple" label={t('nav.lock')} hint={t('nav.lockTitle')} onClick={lock} disabled={locking} className="!h-10 !w-10" />
        </div>
      </div>
    </div>
  )
}
