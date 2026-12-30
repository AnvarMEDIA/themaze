'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { send } from '../access'
import { useFinanceLang, LangToggle } from '../lang'
import { TabStrip } from '../TabStrip'

const TABS = [
  { href: '/admin/mfc',            key: 'mfc.tabDash' },
  { href: '/admin/mfc/expenses',   key: 'mfc.tabList' },
  { href: '/admin/mfc/categories', key: 'mfc.tabCats' },
  { href: '/admin/mfc/telegram',   key: 'mfc.tabTelegram' },
]

/**
 * The section's own bar — the one MFC has, not the second one it used to sit
 * under. As a tab of Finance it cost two stacked strips of chrome and 161px
 * of a phone screen before any spending appeared; standing on its own it
 * costs one.
 *
 * The lock button stays, because the vault it opens is the same one: locking
 * from here closes Finance too, which is the honest thing for a button that
 * says "lock" to do.
 */
export function MfcNav() {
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

  return (
    // Pinned directly under the admin shell's mobile header (h-14), and at the
    // top of the window once the sidebar takes over from lg up.
    <div className="sticky top-14 lg:top-0 z-30 bg-[#080808]/85 backdrop-blur border-b border-[#1A1A1A]">
      <div className="flex items-center gap-1 px-4 lg:px-6 h-14 max-w-[1400px] mx-auto">
        {/* The badge steps aside on a phone. Four tabs, a language toggle and
            a lock button already outgrow 390px — the strip scrolls, and every
            pixel spent on saying where you are is a pixel of a tab label cut
            in half. The sidebar says it anyway. */}
        <div className="hidden sm:flex items-center gap-2 mr-4 flex-shrink-0">
          <span className="w-6 h-6 flex items-center justify-center rounded-md bg-[#C8FF47]/12 text-[#C8FF47]">
            <IconWallet size={14} />
          </span>
          <span className="text-[13px] font-semibold text-white tracking-tight">
            {t('nav.mfc')}
          </span>
        </div>

        <TabStrip tabs={TABS} />

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 flex-shrink-0 pl-1.5">
          <LangToggle compact />
          <button
            onClick={lock}
            disabled={locking}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#888] hover:text-[#C8FF47] hover:bg-[#161616] transition-colors active:scale-[0.97] disabled:opacity-50"
            title={t('nav.lockTitle')}
          >
            <IconLock size={14} />
            <span className="hidden sm:inline">{t('nav.lock')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

function IconWallet({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <rect x="1.5" y="3.5" width="13" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1.5 6.5h13" stroke="currentColor" strokeWidth="1.4" opacity=".6" />
      <circle cx="11.5" cy="9.75" r="1" fill="currentColor" />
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

/**
 * The add button: across the bottom of a phone, where a thumb already is, and
 * a normal button in the page header on a desktop. A bar rather than a round
 * button over the list: that one stood on the amounts. `mfc-add-bar` lifts the
 * messages above it (globals.css).
 */
export function AddButton({ onClick }: { onClick: () => void }) {
  const { t } = useFinanceLang()
  return (
    <>
      <div className="mfc-add-bar sm:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#080808] from-75% to-transparent pointer-events-none">
        <button
          type="button"
          onClick={onClick}
          className="pointer-events-auto w-full h-12 rounded-xl bg-[#C8FF47] text-[#0A0A0A] text-[15px] font-bold transition-transform duration-150 ease-out active:scale-[0.98]"
        >
          + {t('mfc.add')}
        </button>
      </div>

      <button
        type="button"
        onClick={onClick}
        className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C8FF47] text-[#0A0A0A]
                   text-[13px] font-bold transition-colors duration-150 hover:bg-[#D6FF6E] active:scale-[0.97]"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
        {t('mfc.addShort')}
      </button>
    </>
  )
}
