'use client'

import { useAdminLang } from '@/components/admin/lang'
import { Button, Icon } from '@/components/admin/ui'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { indexNowMessage, type IndexNowReply } from '@/lib/indexNowStatus'

/**
 * Manual fan-out button — POSTs `/api/admin/notify-indexing` with no
 * body to ping every public URL on the site (home, services, portfolio,
 * insights, every category / client / tag / project / post page) to
 * the IndexNow protocol participants (Bing, Yandex, Seznam, Naver, Yep).
 *
 * Auto-pings already happen on every publish; this is the manual
 * "kick the tyres" button after a redesign or migration.
 */
export function NotifyIndexingButton() {
  const { lang, say } = useAdminLang()
  const [busy, setBusy] = useState(false)

  const click = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/notify-indexing', { method: 'POST' })
      const reply = await res.json().catch(() => ({})) as IndexNowReply
      const { ok, text } = indexNowMessage(res.status, reply, lang)
      if (ok) toast.success(text)
      else toast.error(text, { duration: 6000 })
    } catch {
      toast.error(say('The site did not answer: check the connection', 'Нет связи с сайтом: проверьте интернет'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      look="calm"
      onClick={click}
      disabled={busy}
      title={say('Sends every public page to Bing, Yandex, Seznam and Naver through IndexNow', 'Отправляет адреса всех страниц в Bing, Яндекс, Seznam и Naver через IndexNow')}
      className="shrink-0"
    >
      <Icon name="arrow-clockwise" size={15} className={busy ? 'motion-safe:animate-spin' : ''} />
      {busy ? say('Sending…', 'Отправляю…') : say('Notify search engines', 'Сообщить поисковикам')}
    </Button>
  )
}
