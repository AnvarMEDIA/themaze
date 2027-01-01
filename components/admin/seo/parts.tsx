'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { useSay, useSpeak } from '@/components/admin/lang'
import { Segmented } from '@/components/admin/SitePreview'
import { Button, Empty, PAGE, TILE, cx } from '@/components/admin/ui'
import type { Two } from '@/lib/admin/lang'
import { SITE_LOCALES, type SiteLocale } from '@/lib/locale'
import { PAGE_GROUPS, type SeoPage } from '@/lib/seoPages'
import type { SeoOwn, SeoSettings } from '@/lib/seoSettings'
import type { SeoChange } from '@/lib/validation'

/** What the five screens of the SEO section share. */

/** Messages come from above here: below is the bar that saves. */
export const ABOVE = { position: 'top-center' } as const

/** The stored settings, the site's own texts, and a way to change one part. */
export function useSeo() {
  const say = useSay(), speak = useSpeak()
  const [data, setData] = useState<{ seo: SeoSettings; own: SeoOwn } | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const res = await fetch('/api/seo', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      setData(await res.json())
    } catch { setFailed(true) }
  }, [])
  useEffect(() => { void load() }, [load])

  const save = useCallback(async (change: SeoChange, done?: string): Promise<SeoSettings | null> => {
    setSaving(true)
    try {
      const res = await fetch('/api/seo', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) })
      const answer = await res.json().catch(() => null) as { seo?: SeoSettings; error?: string } | null
      if (!res.ok || !answer?.seo) throw new Error(answer?.error || speak('Not saved', 'Не сохранилось'))
      const { seo } = answer
      setData((d) => d && { ...d, seo })
      if (done) toast.success(done, ABOVE)
      return seo
    } catch (err) {
      toast.error(err instanceof TypeError ? speak('No connection: nothing is saved', 'Нет связи: ничего не сохранено') : (err as Error).message, { ...ABOVE, duration: 6000 })
      return null
    } finally { setSaving(false) }
  }, [speak])

  const error = failed && (
    <div className={PAGE}>
      <div role="alert" className="adm-glow-yellow rounded-adm-lg bg-adm-panel">
        <Empty title={say('The settings did not load', 'Настройки не загрузились')} hint={say('Nothing is lost. Check the connection and try again.', 'Ничего не потеряно. Проверьте интернет и попробуйте ещё раз.')}>
          <Button onClick={load}>{say('Try again', 'Повторить')}</Button>
        </Empty>
      </div>
    </div>
  )
  return { data, error, saving, save }
}

/**
 * Saving, where the hands are: these screens are longer than the window, and
 * a button at the top would be out of sight. It is here only while there is
 * something to save.
 */
export function SaveBar({ shown, saving, blocked = false, label, onSave, onUndo, children }: {
  shown: boolean
  saving: boolean
  /** There is a mistake to correct first. */
  blocked?: boolean
  label?: string
  onSave: () => void
  onUndo: () => void
  /** One more way to save. */
  children?: ReactNode
}) {
  const say = useSay()
  if (!shown) return null
  return (
    <div role="region" aria-label={say('Unsaved changes', 'Несохранённые изменения')} className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto mt-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-adm-lg bg-adm-pill p-2 shadow-adm-lg">
      <span className={cx('px-3 text-[13px] text-adm-soft max-sm:w-full max-sm:pt-1 max-sm:text-center', !!children && !blocked && 'max-sm:hidden')}>{blocked ? say('Correct the code first', 'Сначала исправьте код') : say('Not saved yet', 'Ещё не сохранено')}</span>
      <Button look="quiet" onClick={onUndo} disabled={saving}>{say('Undo', 'Отменить')}</Button>
      {!blocked && children}
      <Button onClick={onSave} disabled={saving || blocked}>{saving ? say('Saving…', 'Сохраняю…') : label ?? say('Save', 'Сохранить')}</Button>
    </div>
  )
}

/** As tall as its text, where the browser can do that; elsewhere it scrolls and can be pulled. */
export const GROWS = '[field-sizing:content]'

/** Leaving with something unsaved asks first. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
}

/** The page and the language named in the address (?page=…&lang=…), where the check leads here. */
export function useAsked(paths: readonly string[], onPage: (path: string) => void, onLang: (l: SiteLocale) => void) {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const page = q.get('page'), lang = q.get('lang')
    if (page !== null && paths.includes(page)) onPage(page)
    if ((SITE_LOCALES as readonly string[]).includes(lang ?? '')) onLang(lang as SiteLocale)
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

export function LangPicker({ value, onChange, counts }: { value: SiteLocale; onChange: (l: SiteLocale) => void; /** Beside each language. */ counts?: Record<SiteLocale, number> }) {
  const say = useSay()
  return (
    <Segmented
      label={say('Language of the page', 'Язык страницы')}
      value={value}
      onChange={onChange}
      options={(['ru', 'uz', 'en'] as const).map((l) => ({ value: l, label: counts ? `${l.toUpperCase()} · ${counts[l]}` : l.toUpperCase() }))}
    />
  )
}

/** The pages by groups, the one being edited white. */
export function PageList({ pages, chosen, onChoose, note }: { pages: readonly SeoPage[]; chosen: string | null; onChoose: (path: string) => void; note: (path: string) => ReactNode }) {
  const say = useSay()
  const groups = [...new Set(pages.map((p) => p.group))]
  return (
    <nav aria-label={say('Pages', 'Страницы сайта')} className="space-y-3">
      {groups.map((g) => (
        <div key={g}>
          <p className="px-3 pb-1.5 pt-2 text-[12px] text-adm-dim">{say(...PAGE_GROUPS[g])}</p>
          <ul className="space-y-[3px]">
            {pages.filter((p) => p.group === g).map((p) => (
              <li key={p.path}>
                <button
                  type="button"
                  onClick={() => onChoose(p.path)}
                  aria-current={p.path === chosen ? 'true' : undefined}
                  className={cx(TILE, 'flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2 text-left text-[14px] text-adm-ink transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]', p.path === chosen && '!bg-adm-pill shadow-adm')}
                >
                  <span className="min-w-0 truncate">{say(...p.name)}</span>
                  <span className="shrink-0 text-[12px] tabular-nums text-adm-dim">{note(p.path)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** How long a text is, and what that means where it is shown. */
export function Length({ n, good, long, short }: { n: number; good: readonly [number, number]; long: Two; short: Two }) {
  const say = useSay()
  const off = n > good[1] ? long : n < good[0] ? short : null
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <span className="tabular-nums">{say(`${n} characters`, `${n} зн.`)}</span>
      <span className={off ? 'text-adm-yellow-ink' : 'text-adm-green-ink'}>{off ? say(...off) : say('a good length', 'хорошая длина')}</span>
    </span>
  )
}

export const localePath = (l: SiteLocale, path: string) => `${l === 'en' ? '' : `/${l}`}${path ? `/${path}` : ''}` || '/'

/** The list and the editor are side by side: the editor follows the list, nothing has to scroll. */
export const wideScreen = () => window.matchMedia('(min-width: 1024px)').matches
