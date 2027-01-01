'use client'

import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ADMIN_LANGS, ADMIN_LANG_COOKIE, LOCALE, SAY, isAdminLang, type AdminLang, type Say } from '@/lib/admin/lang'
import { PRESS, cx } from './ui'

/** Where Finance kept its own choice before the whole panel had one. */
const BEFORE = 'maze_finance_lang'

interface Ctx { lang: AdminLang; setLang: (to: AdminLang) => void }
const LangContext = createContext<Ctx | null>(null)

/** One language for the whole panel. `initial` comes from the server, so the first page is already in it. */
export function AdminLangProvider({ initial, children }: { initial: AdminLang; children: React.ReactNode }) {
  const router = useRouter()
  const [lang, set] = useState<AdminLang>(initial)

  const setLang = useCallback((to: AdminLang) => {
    set(to)
    document.cookie = `${ADMIN_LANG_COOKIE}=${to}; path=/; max-age=31536000; samesite=lax`
    // What the server wrote is asked for again, in the new language; nothing typed is lost.
    router.refresh()
  }, [router])

  useEffect(() => {
    if (document.cookie.includes(`${ADMIN_LANG_COOKIE}=`)) return
    try {
      const before = window.localStorage.getItem(BEFORE)
      if (isAdminLang(before)) setLang(before)
    } catch { /* storage refused: the browser's language */ }
  }, [setLang])

  useEffect(() => { document.documentElement.lang = lang }, [lang])

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang])
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export function useAdminLang(): Ctx & { say: Say; locale: string } {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useAdminLang must be used within AdminLangProvider')
  return { ...ctx, say: SAY[ctx.lang], locale: LOCALE[ctx.lang] }
}

/** `say('Save', 'Сохранить')`: the same function for as long as the language stays, safe in an effect's list. */
export const useSay = (): Say => useAdminLang().say

/**
 * The same words for what is said later, from an effect or a callback, in the
 * language of that moment. It never changes, so switching the language does
 * not read a screen's data again and nothing half-typed in a form is lost.
 */
export function useSpeak(): Say {
  const now = useRef(useAdminLang().say)
  now.current = useAdminLang().say
  return useCallback((en, ru) => now.current(en, ru), [])
}

/** RU and EN, beside the switch of the theme and shaped like it. */
export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang, say } = useAdminLang()
  return (
    <div role="group" aria-label={say('Language', 'Язык')} className={cx('flex shrink-0 rounded-adm-sm bg-adm-ink/[0.07] p-[3px]', className)}>
      {ADMIN_LANGS.map((to) => (
        <button
          key={to}
          type="button"
          onClick={() => setLang(to)}
          aria-pressed={lang === to}
          title={to === 'en' ? 'English' : 'Русский'}
          className={cx('flex h-[34px] w-[38px] items-center justify-center rounded-[10px] text-[13px]', PRESS, lang === to ? 'bg-adm-pill text-adm-ink' : 'text-adm-dim hover:text-adm-ink')}
        >
          {to.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
