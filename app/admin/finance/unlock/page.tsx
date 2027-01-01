'use client'

import { Gate } from '@/components/admin/Gate'
import { Button, FIELD, Labelled, button, cx } from '@/components/admin/ui'
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { send } from '@/components/admin/finance/access'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { LoadError } from '@/components/admin/finance/LoadError'

type Mode = 'loading' | 'failed' | 'set' | 'enter'

/**
 * Where to go once the vault is open.
 *
 * One password guards two sections now — Finance and MFC — so the screen that
 * sent you here says where to return via `?next=`. Only a path inside the
 * panel is honoured, and never a protocol-relative one: `//evil.example` is a
 * valid URL to a browser and would turn this into an open redirect.
 */
function destination(): string {
  if (typeof window === 'undefined') return '/admin/finance'
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  const safe = next.startsWith('/admin/') && !next.startsWith('//') && !next.includes('/unlock')
  return safe ? next : '/admin/finance'
}

export default function FinanceUnlockPage() {
  const { t } = useFinanceLang()
  const [mode, setMode] = useState<Mode>('loading')
  const [pw, setPw] = useState('')
  const [adminPw, setAdminPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const check = useCallback(async () => {
    setMode('loading')
    const res = await send('/api/finance/status', { cache: 'no-store' })
    if (res.status === 401) { window.location.href = '/admin/login'; return }
    const d = res.ok ? (await res.json().catch(() => null)) as { passwordSet: boolean; unlocked: boolean } | null : null
    // Not knowing whether there is a password is not the same as there being
    // none: offering to set one here would lock the owner out of their own.
    if (!d) { setMode('failed'); return }
    if (d.unlocked) { window.location.href = destination(); return }
    setMode(d.passwordSet ? 'enter' : 'set')
  }, [])
  useEffect(() => { check() }, [check])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'set' && pw !== confirm) { toast.error(t('unlock.mismatch')); return }
    setBusy(true)
    const res = await send(mode === 'set' ? '/api/finance/password' : '/api/finance/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mode === 'set' ? { password: pw, adminPassword: adminPw } : { password: pw }),
    })
    if (res.ok) { window.location.href = destination(); return }
    setBusy(false)

    const { error } = await res.json().catch(() => ({})) as { error?: string }
    if (error === 'Unauthorised') { window.location.href = '/admin/login'; return }
    if (res.status === 409) { check(); return }
    // Nobody looked at the password, so it is neither wrong nor to be retyped.
    if (res.status === 0 || res.status >= 500) {
      toast.error(t(mode === 'set' ? 'unlock.setFail' : 'unlock.noCheck'))
      return
    }
    toast.error(t(
      res.status === 429                    ? 'unlock.tooMany'
      : mode === 'enter'                    ? 'unlock.incorrect'
      : error === 'admin_password_required' ? 'unlock.adminPwWrong'
      : error === 'Invalid data'            ? 'unlock.min8'
      : 'unlock.setFail',
    ))
    setPw('')
    setAdminPw('')
    setConfirm('')
  }

  if (mode === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-adm-page">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-adm-ink/15 border-t-adm-ink/60" />
      </div>
    )
  }

  const setting = mode === 'set'

  return (
    <Gate title={t('unlock.title')} text={setting ? t('unlock.subSet') : t('unlock.subEnter')}>
      {mode === 'failed' ? <LoadError onRetry={check} /> : (
        <form onSubmit={submit} className="space-y-4">
          <Labelled label={setting ? t('unlock.newLabel') : t('unlock.enterLabel')}>
            <input
              type="password"
              required
              autoFocus
              minLength={setting ? 8 : undefined}
              autoComplete={setting ? 'new-password' : 'current-password'}
              placeholder={setting ? t('unlock.newPlaceholder') : t('unlock.enterPlaceholder')}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className={input}
            />
          </Labelled>

          {setting && (
            <>
              <Labelled label={t('unlock.confirm')}>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder={t('unlock.confirmPlaceholder')}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={input}
                />
              </Labelled>
              <Labelled label={t('unlock.adminPw')} hint={t('unlock.adminPwHint')}>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder={t('unlock.adminPwPlaceholder')}
                  value={adminPw}
                  onChange={(e) => setAdminPw(e.target.value)}
                  className={input}
                />
              </Labelled>
            </>
          )}

          <Button type="submit" disabled={busy} className="!h-12 w-full">
            {busy ? t('unlock.wait') : setting ? t('unlock.setBtn') : t('unlock.unlockBtn')}
          </Button>
          {setting && <p className="text-[12px] leading-relaxed text-adm-dim">{t('unlock.note')}</p>}
        </form>
      )}
      <a href="/admin" className={button('quiet', 'mt-3 w-full')}>{t('unlock.back')}</a>
    </Gate>
  )
}

const input = cx(FIELD, '!h-12 !bg-adm-card')
