'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../ui'
import { useFinanceLang } from './lang'

/**
 * A stray tap beside a form, or Esc, must not throw away what is typed in it.
 * With something unsaved the first one asks; Cancel and × say what they mean
 * and close at once.
 *
 * The backdrop has to `keepFocus`, or by the time it is clicked the field that
 * was being typed in has lost the focus it should get back.
 */
export const keepFocus = (e: React.MouseEvent) => e.preventDefault()

export function useLeaveGuard(open: boolean, isDirty: () => boolean, onClose: () => void) {
  const [asking, setAsking] = useState(false)
  const back = useRef<HTMLElement | null>(null)
  useEffect(() => { setAsking(false) }, [open])

  const stay = useCallback(() => {
    setAsking(false)
    back.current?.focus()
  }, [])

  const tryClose = useCallback(() => {
    if (!isDirty()) { onClose(); return }
    back.current = document.activeElement as HTMLElement | null
    setAsking(true)
  }, [isDirty, onClose])

  return { asking, tryClose, stay }
}

/** No entrance animation: it answers Esc, and a key press is answered at once. */
export function LeavePrompt({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const { t } = useFinanceLang()
  return (
    <div
      role="alertdialog"
      aria-label={t('form.leaveQ')}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[120] mx-auto flex max-w-md flex-col gap-2 rounded-adm-lg bg-adm-pill p-2 shadow-adm-lg sm:flex-row sm:items-center sm:pl-5"
    >
      <p className="py-1 text-center text-[14px] text-adm-ink sm:mr-auto sm:text-left">{t('form.leaveQ')}</p>
      <div className="grid grid-cols-2 gap-1">
        <Button look="danger" onClick={onLeave}>{t('form.leave')}</Button>
        <Button autoFocus onClick={onStay}>{t('form.stay')}</Button>
      </div>
    </div>
  )
}
