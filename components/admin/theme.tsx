'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import { ADMIN_THEME_KEY, type AdminTheme } from '@/lib/admin/theme'
import { useSay } from './lang'
import { Icon, PRESS, cx } from './ui'

// The layout effect has nothing to do on the server, and says so loudly.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

const stored = (): AdminTheme => {
  try { return window.localStorage.getItem(ADMIN_THEME_KEY) === 'dark' ? 'dark' : 'light' } catch { return 'light' }
}

/**
 * Light or dark, for the whole panel. The script in the layout has set it by
 * the time this runs; here it is set again for somebody who came over from the
 * site without a page load, and another tab is followed.
 */
export function ThemeSwitch({ className }: { className?: string }) {
  const say = useSay()
  const [theme, setTheme] = useState<AdminTheme>('light')

  useBeforePaint(() => {
    const follow = () => {
      const now = stored()
      document.documentElement.dataset.admin = now
      setTheme(now)
    }
    follow()
    const other = (e: StorageEvent) => { if (e.key === ADMIN_THEME_KEY) follow() }
    window.addEventListener('storage', other)
    return () => window.removeEventListener('storage', other)
  }, [])

  const choose = (to: AdminTheme) => {
    setTheme(to)
    document.documentElement.dataset.admin = to
    try { window.localStorage.setItem(ADMIN_THEME_KEY, to) } catch { /* this visit only */ }
  }

  return (
    <div role="group" aria-label={say('Theme', 'Тема')} className={cx('flex shrink-0 rounded-adm-sm bg-adm-ink/[0.07] p-[3px]', className)}>
      {([['light', 'sun', say('Light theme', 'Светлая тема')], ['dark', 'moon', say('Dark theme', 'Тёмная тема')]] as const).map(([to, icon, label]) => (
        <button
          key={to}
          type="button"
          onClick={() => choose(to)}
          aria-pressed={theme === to}
          aria-label={label}
          title={label}
          className={cx('flex h-[34px] w-[38px] items-center justify-center rounded-[10px]', PRESS, theme === to ? 'bg-adm-pill text-adm-ink' : 'text-adm-dim hover:text-adm-ink')}
        >
          <Icon name={icon} size={16} />
        </button>
      ))}
    </div>
  )
}
