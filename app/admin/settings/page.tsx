'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { Blank, Button, FIELD, Icon, Labelled, PAGE, PageTitle, Panel, PanelHead } from '@/components/admin/ui'
import { useEffect, useRef, useState } from 'react'
import type { SiteSettings } from '@/lib/settings'
import toast from 'react-hot-toast'
import { MfaSection } from '@/components/admin/MfaSection'
import { NotificationsSection } from '@/components/admin/NotificationsSection'

const DEFAULT: SiteSettings = {
  email: '', phone: '', telegram: '', whatsapp: '',
  address: '', addressDetail: '',
  instagram: '', behance: '', linkedin: '', twitter: '',
  favicon: '',
}

export default function AdminSettingsPage() {
  const say = useSay()
  const speak = useSpeak()
  const [form,    setForm]    = useState<SiteSettings>(DEFAULT)
  const [loading, setLoading] = useState(true)
  const [saving,  setSaving]  = useState(false)
  const [backing, setBacking] = useState(false)

  const runBackup = async () => {
    setBacking(true)
    try {
      const res = await fetch('/api/backup', { cache: 'no-store' })
      const data = await res.json().catch(() => ({})) as {
        ok?: boolean; url?: string; error?: string; reason?: string; unread?: string[]; finance?: 'saved' | 'failed'
      }
      if (!res.ok || data.ok === false) {
        toast.error(data.error ?? data.reason ?? say('Could not make the copy', 'Не удалось сделать копию'))
        return
      }
      const missing = [...(data.unread ?? []), ...(data.finance === 'failed' ? ['finance'] : [])]
      if (missing.length > 0) {
        toast.error(say(`The copy is saved without: ${missing.join(', ')}. Try again.`, `Копия сохранена без: ${missing.join(', ')}. Повторите.`))
        return
      }
      toast.success(data.url ? say('The copy is saved', 'Копия сохранена') : say('The copy is ready', 'Копия готова'))
    } catch {
      toast.error(say('Could not make the copy', 'Не удалось сделать копию'))
    } finally {
      setBacking(false)
    }
  }

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: Partial<SiteSettings>) =>
        setForm((prev) => ({ ...prev, ...data })),
      )
      .catch(() => toast.error(speak('Could not load the settings', 'Не удалось загрузить настройки')))
      .finally(() => setLoading(false))
  }, [speak])

  const saveForm = async (next: SiteSettings, successMsg = say('The settings are saved', 'Настройки сохранены')) => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({})) as { error?: string; details?: unknown }
      throw new Error(data.error ?? say('Save failed', 'Не удалось сохранить'))
    }
    toast.success(successMsg)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await saveForm(form)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Save failed', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  const set = (key: keyof SiteSettings, val: string) =>
    setForm((p) => ({ ...p, [key]: val }))

  const faviconInputRef = useRef<HTMLInputElement>(null)
  const [uploadingFavicon, setUploadingFavicon] = useState(false)

  const handleFaviconFile = async (file: File | undefined) => {
    if (!file) return
    const isIco = /\.ico$/i.test(file.name) ||
      file.type === 'image/x-icon' ||
      file.type === 'image/vnd.microsoft.icon'
    if (!file.type.startsWith('image/') && !isIco) {
      toast.error(say('A picture is needed: ICO, PNG or SVG', 'Нужна картинка: ICO, PNG или SVG'))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(say('The icon must be under 2 MB', 'Иконка должна быть меньше 2 МБ'))
      return
    }

    setUploadingFavicon(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('folder', 'favicon')
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json() as { url?: string; error?: string }
      if (!res.ok || !data.url) {
        toast.error(data.error ?? say('Upload failed', 'Не удалось загрузить'))
        return
      }
      const next = { ...form, favicon: data.url }
      setForm(next)
      await saveForm(next, say('The icon is saved', 'Иконка сохранена'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Upload failed', 'Не удалось загрузить'))
    } finally {
      setUploadingFavicon(false)
    }
  }

  const removeFavicon = async () => {
    const next = { ...form, favicon: '' }
    setForm(next)
    try {
      await saveForm(next, say('The icon is removed', 'Иконка убрана'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Could not remove', 'Не удалось убрать'))
    }
  }

  const groups: { title: string; note?: string; fields: { key: keyof SiteSettings; label: string; placeholder: string; type?: string }[] }[] = [
    {
      title: say('Contacts', 'Контакты'),
      fields: [
        { key: 'email',    label: 'Email',    placeholder: 'go@themaze.uz', type: 'email' },
        { key: 'phone',    label: say('Phone', 'Телефон'), placeholder: '+998 71 123 45 67' },
        { key: 'telegram', label: 'Telegram', placeholder: '@mazestudio' },
        // Empty: no WhatsApp on the site. A number becomes a wa.me link.
        { key: 'whatsapp', label: 'WhatsApp', placeholder: '+998 99 722 70 70' },
      ],
    },
    {
      title: say('Social media', 'Соцсети'),
      fields: [
        { key: 'instagram', label: 'Instagram',   placeholder: 'https://instagram.com/mazestudio' },
        { key: 'behance',   label: 'Behance',     placeholder: 'https://behance.net/mazestudio' },
        { key: 'linkedin',  label: 'LinkedIn',    placeholder: 'https://linkedin.com/company/mazestudio' },
        { key: 'twitter',   label: 'X (Twitter)', placeholder: 'https://x.com/mazestudio' },
      ],
    },
    {
      title: say('Office', 'Офис'),
      // The site takes the office from lib/company.ts, where the street, the
      // hours and the map pin are confirmed and changed together.
      note: say(
        'The site does not show these two yet: only the city is named. The street, the hours and the map appear once the owner confirms the address of the office (lib/company.ts).',
        'Эти два поля на сайт сейчас не выводятся: везде показан только город. Улица, часы работы и карта появятся, когда владелец подтвердит адрес офиса (файл lib/company.ts).',
      ),
      fields: [
        { key: 'address',       label: say('City and country', 'Город и страна'), placeholder: say('Tashkent, Uzbekistan', 'Ташкент, Узбекистан') },
        { key: 'addressDetail', label: say('Address', 'Адрес'),                   placeholder: say('Mirzo Ulugbek district', 'Мирзо-Улугбекский район') },
      ],
    },
  ]

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Site settings', 'Настройки сайта')}
        hint={say('Contacts, links, alerts and the safety of the panel', 'Контакты, ссылки, уведомления и безопасность админки')}
        action={<Button type="submit" form="site-settings" disabled={saving || loading}>{saving ? say('Saving…', 'Сохраняю…') : say('Save', 'Сохранить')}</Button>}
      />

      <form id="site-settings" onSubmit={handleSubmit} className="grid items-start gap-2 lg:grid-cols-2">
        {loading ? [...Array(4)].map((_, i) => <Blank key={i} className="h-80" />) : (
          <>
            {groups.map((group) => (
              <Panel key={group.title}>
                <PanelHead className="mb-5" title={group.title} />
                <div className="grid gap-4 sm:grid-cols-2">
                  {group.fields.map(({ key, label, placeholder, type }) => (
                    <Labelled key={key} label={label}>
                      <input type={type ?? 'text'} placeholder={placeholder} value={form[key]} onChange={(e) => set(key, e.target.value)} className={FIELD} />
                    </Labelled>
                  ))}
                </div>
                {group.note && <p className="mt-4 text-[12px] leading-relaxed text-adm-dim">{group.note}</p>}
              </Panel>
            ))}

            <Panel>
              <PanelHead className="mb-5" title={say('Site icon', 'Иконка сайта')} />
              <div className="flex items-center gap-4">
                <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-adm bg-adm-card p-3 text-adm-dim">
                  {form.favicon ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={form.favicon} alt={say('The site’s icon', 'Иконка сайта')} className="max-h-full max-w-full object-contain" />
                  ) : <Icon name="image" size={22} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-2">
                    <Button look="calm" onClick={() => faviconInputRef.current?.click()} disabled={uploadingFavicon}>
                      {uploadingFavicon ? say('Uploading…', 'Загружаю…') : form.favicon ? say('Replace', 'Заменить') : say('Upload', 'Загрузить')}
                    </Button>
                    {form.favicon && <Button look="quiet" onClick={removeFavicon}>{say('Remove', 'Удалить')}</Button>}
                  </div>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept=".ico,.png,.svg,image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleFaviconFile(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                  <p className="mt-2 text-[12px] text-adm-dim">{say('ICO, PNG or SVG up to 2 MB, 32×32 or 64×64', 'ICO, PNG или SVG до 2 МБ, 32×32 или 64×64')}</p>
                </div>
              </div>
              <div className="mt-4">
                <Labelled label={say('Link to the icon', 'Ссылка на иконку')}>
                  <input type="text" placeholder="https://…" value={form.favicon} onChange={(e) => set('favicon', e.target.value)} className={FIELD} />
                </Labelled>
              </div>
            </Panel>
          </>
        )}
      </form>

      <div className="mt-2 grid items-start gap-2 lg:grid-cols-2">
        <NotificationsSection />
        <MfaSection />
        <Panel>
          <PanelHead title={say('Backups', 'Резервные копии')} action={<Button look="calm" onClick={runBackup} disabled={backing}>{backing ? say('Copying…', 'Копирую…') : say('Copy now', 'Сделать копию')}</Button>} />
          <p className="mt-3 text-[13px] leading-relaxed text-adm-dim">
            {say('A copy is made every night at 08:17 Tashkent time and kept in', 'Копия делается каждую ночь в 08:17 по Ташкенту и лежит в')}{' '}
            <code className="font-mono text-[12px] text-adm-ink">maze-backups/</code>.{' '}
            {say('Finance and MFC have a copy of their own, in Finance → Settings.', 'У Финансов и MFC своя копия: Финансы → Настройки.')}
          </p>
        </Panel>
      </div>
    </div>
  )
}
