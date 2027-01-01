'use client'

import { useCallback, useEffect, useRef } from 'react'
import { IconButton } from '../ui'
import { useFinanceLang } from './lang'
import { useDialogFocus } from './useDialogFocus'
import { LeavePrompt, keepFocus, useLeaveGuard } from './leaveGuard'

/**
 * Minimal centered modal. Enters from scale(0.97)+opacity (never scale(0)),
 * ease-out, ≤200ms — modals keep transform-origin center. Closes on Esc /
 * backdrop click, asking first when a field in it has been changed. Respects reduced-motion via a media query on the utility.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  changed = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  maxWidth?: string
  /** Something was changed by other means than a field: a button, a swatch. */
  changed?: boolean
}) {
  const { t } = useFinanceLang()
  const touched = useRef(false)
  const dialog = useRef<HTMLDivElement>(null)
  useDialogFocus(open, dialog)
  useEffect(() => { touched.current = false }, [open])
  const isDirty = useCallback(() => touched.current || changed, [changed])
  const { asking, tryClose, stay } = useLeaveGuard(open, isDirty, onClose)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (asking) stay()
      else tryClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, asking, stay, tryClose])

  if (!open) return null

  return (
    <div
      ref={dialog}
      tabIndex={-1}
      className="outline-none fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0 bg-adm-shade/70 fin-fade" onMouseDown={keepFocus} onClick={tryClose} />
      {/* Every field's change bubbles up to it. */}
      <div onChange={() => { touched.current = true }} className={`fin-pop relative my-4 w-full sm:my-8 ${maxWidth} rounded-adm-lg bg-adm-card shadow-adm-lg`}>
        <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
          <h2 className="pt-1.5 text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink">{title}</h2>
          <IconButton icon="x" label={t('common.close')} title={undefined} onClick={onClose} className="-mr-2 -mt-0.5" />
        </div>
        <div className="px-4 pb-4 pt-4 sm:px-6 sm:pb-6">{children}</div>
      </div>
      {asking && <LeavePrompt onStay={stay} onLeave={onClose} />}
    </div>
  )
}
