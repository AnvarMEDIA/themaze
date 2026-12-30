'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { send } from '@/components/admin/finance/access'
import { useFinanceLang, LangToggle } from '@/components/admin/finance/lang'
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
      <div className="min-h-screen flex items-center justify-center bg-[#080808]">
        <div className="w-6 h-6 rounded-full border-2 border-[#252525] border-t-[#C8FF47] animate-spin" />
      </div>
    )
  }

  if (mode === 'failed') {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 bg-[#080808]">
        <div className="absolute top-5 right-5"><LangToggle /></div>
        <div className="w-full max-w-sm"><LoadError onRetry={check} /></div>
      </div>
    )
  }

  const setting = mode === 'set'

  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-[#080808]">
      <div className="absolute top-5 right-5"><LangToggle /></div>
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="inline-flex w-12 h-12 items-center justify-center rounded-xl bg-[#C8FF47]/12 text-[#C8FF47] mb-4">
            <svg width="22" height="22" viewBox="0 0 16 16" fill="none">
              <rect x="3" y="7" width="10" height="7" rx="1.8" stroke="currentColor" strokeWidth="1.4" />
              <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </div>
          <p className="text-lg font-bold text-[#EDEBE3] tracking-tight">{t('unlock.title')}</p>
          <p className="text-[13px] text-[#8A8A8A] mt-1">
            {setting ? t('unlock.subSet') : t('unlock.subEnter')}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8A8A8A] block mb-2">
              {setting ? t('unlock.newLabel') : t('unlock.enterLabel')}
            </label>
            <input
              type="password"
              required
              autoFocus
              minLength={setting ? 8 : undefined}
              autoComplete={setting ? 'new-password' : 'current-password'}
              placeholder={setting ? t('unlock.newPlaceholder') : t('unlock.enterPlaceholder')}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="w-full bg-[#111] border border-[#252525] rounded-lg px-4 py-3.5 text-[#EDEBE3] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#C8FF47] transition-colors"
            />
          </div>

          {setting && (
            <div>
              <label className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8A8A8A] block mb-2">{t('unlock.confirm')}</label>
              <input
                type="password"
                required
                autoComplete="new-password"
                placeholder={t('unlock.confirmPlaceholder')}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full bg-[#111] border border-[#252525] rounded-lg px-4 py-3.5 text-[#EDEBE3] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#C8FF47] transition-colors"
              />
            </div>
          )}

          {setting && (
            <div className="pt-1">
              <label className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8A8A8A] block mb-2">{t('unlock.adminPw')}</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder={t('unlock.adminPwPlaceholder')}
                value={adminPw}
                onChange={(e) => setAdminPw(e.target.value)}
                className="w-full bg-[#111] border border-[#252525] rounded-lg px-4 py-3.5 text-[#EDEBE3] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#C8FF47] transition-colors"
              />
              <p className="text-[11px] text-[#8A8A8A] mt-1.5">{t('unlock.adminPwHint')}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 bg-[#C8FF47] text-[#0A0A0A] font-bold rounded-lg text-sm hover:bg-[#F0EEE6] transition-colors disabled:opacity-60 active:scale-[0.99]"
          >
            {busy ? t('unlock.wait') : setting ? t('unlock.setBtn') : t('unlock.unlockBtn')}
          </button>
        </form>

        {setting && (
          <p className="text-[11px] text-[#8A8A8A] mt-4 text-center leading-relaxed">
            {t('unlock.note')}
          </p>
        )}

        <a href="/admin" className="block text-center text-xs text-[#8A8A8A] hover:text-[#EDEBE3] transition-colors mt-6">
          {t('unlock.back')}
        </a>
      </div>
    </div>
  )
}
