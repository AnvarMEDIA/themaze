'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { ServiceCover } from '@/lib/serviceCovers'
import { useAdminLang } from '@/components/admin/lang'
import { Button, FIELD, Labelled, PAGE, PageTitle, Panel, PanelHead, button, cx } from '@/components/admin/ui'
import { CoverSlot } from './CoverSlot'
import { saveCover, savedAt, type UploadedCover } from './coverClient'

/**
 * Admin → Услуги → <service>: the cover of a service page. Two pictures
 * and one alt text in each language (one <img> shows both pictures, so one
 * alt describes them). Every change waits for «Сохранить», which puts it
 * on the site at once and deletes the files no longer used.
 */

export function ServiceCoverEditor({ slug, titles, defaultAlt, cover }: {
  slug: string
  titles: { ru: string; en: string }
  defaultAlt: { ru: string; en: string }
  cover: ServiceCover
}) {
  const router = useRouter()
  const { lang, say } = useAdminLang()
  const [saved, setSaved] = useState(cover)
  const [desktop, setDesktop] = useState(cover.coverDesktop)
  const [mobile, setMobile] = useState(cover.coverMobile)
  const altOf = (c: ServiceCover) => ({ ru: c.coverAlt.ru || defaultAlt.ru, en: c.coverAlt.en || defaultAlt.en })
  const [alt, setAlt] = useState(() => altOf(cover))
  const [busySlots, setBusySlots] = useState({ desktop: false, mobile: false })
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const savedAlt = altOf(saved)
  const dirty = desktop !== saved.coverDesktop || mobile !== saved.coverMobile
    || alt.ru.trim() !== savedAlt.ru || alt.en.trim() !== savedAlt.en
  const busy = busySlots.desktop || busySlots.mobile

  // Leaving with changes not saved: the browser asks first.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const changed = () => setStatus(null)
  const onDesktop = useCallback((u: UploadedCover) => { setDesktop(u.url); setStatus(null) }, [])
  const onMobile = useCallback((u: UploadedCover) => { setMobile(u.url); setStatus(null) }, [])
  const desktopBusy = useCallback((b: boolean) => setBusySlots((s) => ({ ...s, desktop: b })), [])
  const mobileBusy = useCallback((b: boolean) => setBusySlots((s) => ({ ...s, mobile: b })), [])

  const save = async () => {
    setSaving(true)
    setStatus(null)
    try {
      // The default text is kept as "the default": it then follows the service's name.
      const own = (text: string, fallback: string) => (text.trim() === fallback ? '' : text.trim())
      const next = await saveCover(slug, {
        coverDesktop: desktop,
        coverMobile: mobile,
        coverAlt: { ru: own(alt.ru, defaultAlt.ru), en: own(alt.en, defaultAlt.en) },
      }, say)
      setSaved(next)
      setAlt(altOf(next))
      setStatus({ ok: true, text: next.coverDesktop
        ? say('Saved. The page of the service shows the new cover already.', 'Сохранено. Страница услуги уже показывает новую обложку.')
        : say('Saved. The page of the service has no cover.', 'Сохранено. На странице услуги обложки нет.') })
      router.refresh()
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : say('Could not save.', 'Не удалось сохранить.') })
    } finally {
      setSaving(false)
    }
  }

  const unsaved = (now: string | null, before: string | null) =>
    now === before ? null : now ? say('New picture · not saved', 'Новое фото · не сохранено') : say('Removed · not saved', 'Удалено · не сохранено')

  return (
    <div className={PAGE}>
      <PageTitle
        back={{ href: '/login/services', name: say('Services', 'Услуги') }}
        title={titles[lang]}
        hint={say('The cover of the service’s page', 'Обложка страницы услуги')}
        action={(['ru', 'en'] as const).map((l) => (
          <a key={l} href={`${l === 'ru' ? '/ru' : ''}/services/${slug}`} target="_blank" rel="noopener noreferrer" className={button('pill')}>
            {say(`Open ${l.toUpperCase()}`, `Открыть ${l.toUpperCase()}`)}
          </a>
        ))}
      />

      <Panel>
        <PanelHead className="mb-5" title={say('Cover', 'Обложка')} hint={saved.coverUpdatedAt ? say(`saved ${savedAt(saved.coverUpdatedAt, lang)}`, `сохранено ${savedAt(saved.coverUpdatedAt, lang)}`) : undefined} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <CoverSlot
            slug={slug}
            slot="desktop"
            url={desktop}
            unsaved={unsaved(desktop, saved.coverDesktop)}
            note={desktop
              ? say('Shown on a computer, and as the picture of a shared link.', 'Это фото показывается на компьютере и уходит в превью ссылки на страницу.')
              : say('Without it the page has no cover at all, on a computer or a phone.', 'Без десктопного фото обложки на странице нет: ни на компьютере, ни на телефоне.')}
            onUploaded={onDesktop}
            onRemove={() => { setDesktop(null); changed() }}
            onBusyChange={desktopBusy}
          />
          <CoverSlot
            slug={slug}
            slot="mobile"
            url={mobile}
            unsaved={unsaved(mobile, saved.coverMobile)}
            note={!mobile && desktop
              ? say('No mobile picture: a phone shows the desktop one, cropped to 4:3.', 'Нет мобильного фото: на телефоне покажется десктопное, обрезанное до 4:3.')
              : mobile && !desktop
                ? say('The mobile picture is not shown until there is a desktop one.', 'Пока нет десктопного фото, мобильное на сайте не показывается.')
                : undefined}
            onUploaded={onMobile}
            onRemove={() => { setMobile(null); changed() }}
            onBusyChange={mobileBusy}
          />
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {(['ru', 'en'] as const).map((l) => (
            <Labelled key={l} label={`Alt (${l.toUpperCase()})`}>
              <input className={FIELD} value={alt[l]} maxLength={300} placeholder={defaultAlt[l]}
                onChange={(e) => { setAlt((a) => ({ ...a, [l]: e.target.value })); changed() }} />
            </Labelled>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-adm-dim">
          {say(`One text for both pictures: on the page they are one. Empty, it says “${defaultAlt.en}”.`, `Один текст на обе версии: на странице это одна картинка. Пустое поле: «${defaultAlt.ru}».`)}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button onClick={() => void save()} disabled={!dirty || saving || busy}>{saving ? say('Saving…', 'Сохраняем…') : say('Save', 'Сохранить')}</Button>
          {status
            ? <p role="status" className={cx('text-[13px]', status.ok ? 'text-adm-green-ink' : 'text-adm-red-ink')}>{status.text}</p>
            : dirty && <p className="text-[13px] text-adm-dim">{say('There are changes not saved yet.', 'Есть несохранённые изменения.')}</p>}
        </div>
      </Panel>
    </div>
  )
}
