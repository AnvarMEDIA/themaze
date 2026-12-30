'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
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
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[120] mx-auto max-w-md flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-[#333] bg-[#1A1A1A] p-2.5 sm:pl-4 shadow-2xl"
    >
      <p className="py-1 text-center sm:text-left sm:mr-auto text-[13px] text-[#EDEBE3]">{t('form.leaveQ')}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onLeave}
          className="px-3.5 py-2 rounded-lg text-[13px] text-[#FF8A8A] hover:bg-red-500/10 transition-[background-color,transform] duration-150 active:scale-[0.97]"
        >
          {t('form.leave')}
        </button>
        <button
          type="button"
          autoFocus
          onClick={onStay}
          className="px-3.5 py-2 rounded-lg bg-[#C8FF47] text-[#0A0A0A] text-[13px] font-bold hover:bg-[#D6FF6E] transition-[background-color,transform] duration-150 active:scale-[0.97]"
        >
          {t('form.stay')}
        </button>
      </div>
    </div>
  )
}
