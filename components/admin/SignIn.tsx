'use client'

import { useSay } from '@/components/admin/lang'
import { Gate } from '@/components/admin/Gate'
import { useSignedIn } from '@/components/admin/AdminShell'
import { Button, FIELD, Icon, Labelled, cx } from '@/components/admin/ui'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

type Step = 'password' | 'mfa'

export function SignIn() {
  const say = useSay()
  const signedIn = useSignedIn()
  // The session ran out while the panel was open: the bar around this screen
  // is from before. The page loaded anew has none.
  useEffect(() => { if (signedIn) window.location.reload() }, [signedIn])
  const [pw,    setPw]    = useState('')
  const [code,  setCode]  = useState('')
  const [step,  setStep]  = useState<Step>('password')
  const [loading, setLoading] = useState(false)
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (step === 'mfa') codeRef.current?.focus()
  }, [step])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw, totp: step === 'mfa' ? code : undefined }),
      })
      if (res.ok) {
        // Hard navigation — ensures the new httpOnly cookie is sent
        // with the next request so middleware sees it immediately.
        window.location.href = '/login'
        return
      }

      const data = await res.json().catch(() => ({})) as { error?: string; mfa?: boolean }

      if (data.mfa && step === 'password') {
        // Server says MFA is enrolled — switch to second step, keep password.
        setStep('mfa')
        setCode('')
        setLoading(false)
        return
      }

      toast.error(
        data.error === 'Invalid code'        ? say('Wrong code, try again', 'Код не подошёл, попробуйте ещё раз')
        : data.error === 'mfa_required'      ? say('The code from the app is needed', 'Нужен код из приложения')
        : data.error === 'Incorrect password' ? say('Wrong password', 'Неверный пароль')
        : say('Sign-in failed', 'Не удалось войти'),
      )
      if (step === 'password') setPw('')
      else                     setCode('')
      setLoading(false)
    } catch {
      toast.error(say('Something went wrong', 'Что-то пошло не так'))
      setLoading(false)
    }
  }

  const back = () => {
    setStep('password')
    setCode('')
  }

  return (
    <Gate
      title={step === 'mfa' ? say('Authentication code', 'Код подтверждения') : say('Admin panel', 'Админ-панель')}
      text={step === 'mfa' ? say('Open your authenticator app and enter the current code.', 'Откройте приложение-аутентификатор и введите текущий код.') : say('Enter the password to go on.', 'Введите пароль, чтобы продолжить.')}
    >
      <form onSubmit={submit} className="space-y-4">
        {step === 'password' ? (
          <Labelled label={say('Password', 'Пароль')}>
            <input
              type="password"
              required
              autoFocus
              autoComplete="current-password"
              placeholder={say('The panel’s password', 'Пароль админки')}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className={cx(FIELD, '!h-12 !bg-adm-card')}
            />
          </Labelled>
        ) : (
          <Labelled label={say('6 digits', '6 цифр')}>
            <input
              ref={codeRef}
              type="text"
              required
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={cx(FIELD, '!h-14 !bg-adm-card text-center !text-[24px] font-light tabular-nums tracking-[0.2em]')}
            />
          </Labelled>
        )}

        <Button type="submit" disabled={loading || (step === 'mfa' && code.length !== 6)} className="!h-12 w-full">
          {loading ? say('Signing in…', 'Вхожу…') : step === 'mfa' ? say('Verify', 'Подтвердить') : say('Sign in', 'Войти')}
        </Button>

        {step === 'mfa' && <Button look="quiet" onClick={back} className="w-full"><Icon name="caret-left" size={13} />{say('Use a different password', 'Ввести другой пароль')}</Button>}
      </form>
    </Gate>
  )
}
