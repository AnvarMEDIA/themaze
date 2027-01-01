'use client'

import { useSay } from '@/components/admin/lang'
import { Button, Panel, PanelHead, dot } from '@/components/admin/ui'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

/**
 * Shows whether new-inquiry alerts are actually wired up, and lets the studio
 * prove it by sending a test message. Added after a real inquiry arrived with
 * no notification: the integration must be verifiable, not assumed.
 */
export function NotificationsSection() {
  const say = useSay()
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    fetch('/api/notify/test', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { configured: false }))
      .then((d: { configured: boolean }) => setConfigured(d.configured))
      .catch(() => setConfigured(false))
  }, [])

  const sendTest = async () => {
    setSending(true)
    try {
      const res = await fetch('/api/notify/test', { method: 'POST' })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (res.ok && data.ok) toast.success(say('Test message sent: look in Telegram', 'Проверочное сообщение отправлено: посмотрите в Telegram'))
      else if (data.error === 'not_configured') toast.error(say('Telegram is not connected yet', 'Telegram ещё не подключён'))
      else toast.error(say(`Could not send: ${data.error ?? 'unknown error'}`, `Не удалось отправить: ${data.error ?? 'неизвестная ошибка'}`))
    } catch {
      toast.error(say('Could not send the test message', 'Не удалось отправить проверочное сообщение'))
    } finally {
      setSending(false)
    }
  }

  return (
    <Panel>
      <PanelHead
        title={say('Alerts about inquiries', 'Уведомления о заявках')}
        action={<Button look="calm" onClick={sendTest} disabled={sending || configured !== true}>{sending ? say('Sending…', 'Отправляю…') : say('Send a test', 'Отправить проверку')}</Button>}
      />
      <p className="mt-4 flex items-center gap-2.5 text-[14px] text-adm-ink">
        <span className="h-2 w-2 shrink-0 rounded-full" style={dot(configured === null ? 'step3' : configured ? 'green' : 'red')} />
        {configured === null
          ? say('Checking…', 'Проверяю…')
          : configured ? say('Telegram is connected', 'Telegram подключён') : say('Telegram is not connected', 'Telegram не подключён')}
      </p>
      <p className="mt-1.5 text-[12px] leading-relaxed text-adm-dim">
        {configured
          ? say('Every new inquiry from the site is sent to your Telegram chat.', 'Каждая новая заявка с сайта приходит в ваш чат Telegram.')
          : say('Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in the project on Vercel, then deploy again. Inquiries are kept here either way.', 'Задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в проекте на Vercel и выложите сайт снова. Заявки сохраняются здесь в любом случае.')}
      </p>
    </Panel>
  )
}
