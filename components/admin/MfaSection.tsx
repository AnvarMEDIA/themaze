'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { Blank, Button, FIELD, Labelled, Panel, PanelHead } from '@/components/admin/ui'
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

interface SetupPayload {
  secret:  string
  otpauth: string
  qr:      string
}

export function MfaSection() {
  const say = useSay()
  const speak = useSpeak()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [setup,   setSetup]   = useState<SetupPayload | null>(null)
  const [code,    setCode]    = useState('')
  const [busy,    setBusy]    = useState(false)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/mfa', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data = await res.json() as { enabled: boolean }
      setEnabled(data.enabled)
    } catch {
      toast.error(speak('Could not check whether the code is on', 'Не удалось узнать, включён ли код'))
    }
  }, [speak])

  useEffect(() => { refresh() }, [refresh])

  const beginSetup = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/auth/mfa', { method: 'POST' })
      if (!res.ok) throw new Error()
      setSetup(await res.json())
      setCode('')
    } catch {
      toast.error(say('Could not start the setup', 'Не удалось начать настройку'))
    } finally {
      setBusy(false)
    }
  }

  const verifyAndSave = async () => {
    if (!setup) return
    setBusy(true)
    try {
      const res = await fetch('/api/auth/mfa', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: setup.secret, code }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string }
        toast.error(data.error === 'Invalid code' ? say('Wrong code, try again', 'Код не подошёл, попробуйте ещё раз') : say('Could not check the code', 'Не удалось проверить код'))
        setCode('')
        return
      }
      toast.success(say('Two-factor sign-in is on', 'Вход с кодом включён'))
      setSetup(null)
      setCode('')
      refresh()
    } finally {
      setBusy(false)
    }
  }

  const disable = async () => {
    if (!confirm(say('Turn two-factor sign-in off? Only the password will protect the panel.', 'Выключить вход с кодом? Админку будет защищать только пароль.'))) return
    setBusy(true)
    try {
      const res = await fetch('/api/auth/mfa', { method: 'DELETE' })
      if (!res.ok) throw new Error()
      toast.success(say('Two-factor sign-in is off', 'Вход с кодом выключен'))
      refresh()
    } catch {
      toast.error(say('Could not turn it off', 'Не удалось выключить'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel>
      <PanelHead
        title={say('Sign-in code', 'Код при входе')}
        hint={enabled === null ? undefined : enabled
          ? say('On: every sign-in asks for a code from the app', 'Включён: при каждом входе нужен код из приложения')
          : say('Off: a 6-digit code from Google Authenticator, 1Password or Authy, asked for besides the password', 'Выключен: кроме пароля можно спрашивать код из Google Authenticator, 1Password или Authy')}
        action={enabled === null ? <Blank className="h-10 w-24 !rounded-adm-sm !bg-adm-ink/[0.06]" />
          : enabled ? <Button look="calm" onClick={disable} disabled={busy}>{busy ? say('Turning off…', 'Отключаю…') : say('Turn off', 'Отключить')}</Button>
          : !setup && <Button look="calm" onClick={beginSetup} disabled={busy}>{busy ? say('Loading…', 'Загрузка…') : say('Turn on', 'Включить')}</Button>}
      />

      {enabled === false && setup && (
        <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt={say('QR code for the authenticator app', 'QR-код для приложения')} className="h-40 w-40 shrink-0 rounded-adm bg-white p-2" />
          <div className="min-w-0 flex-1 space-y-4">
            <Labelled label={say('1. Scan the code in the app, or type this key', '1. Отсканируйте код в приложении или введите этот ключ')} group>
              <code className="block break-all rounded-adm-sm bg-adm-card p-3 font-mono text-[12px] text-adm-ink">{setup.secret}</code>
            </Labelled>
            <Labelled label={say('2. The 6 digits the app shows', '2. Шесть цифр из приложения')}>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${FIELD} text-center font-mono tracking-[0.3em]`}
              />
            </Labelled>
            <div className="flex gap-2">
              <Button onClick={verifyAndSave} disabled={busy || code.length !== 6}>{busy ? say('Checking…', 'Проверяю…') : say('Turn on', 'Включить')}</Button>
              <Button look="quiet" onClick={() => { setSetup(null); setCode('') }} disabled={busy}>{say('Cancel', 'Отмена')}</Button>
            </div>
          </div>
        </div>
      )}
    </Panel>
  )
}
