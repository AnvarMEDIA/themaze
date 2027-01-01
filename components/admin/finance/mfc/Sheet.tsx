'use client'

import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { useFinanceLang } from '../lang'
import { useDialogFocus } from '../useDialogFocus'
import { keepFocus } from '../leaveGuard'
import { IconButton } from './ui'

const SETTLE = 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)'

/**
 * The one window of MFC: a sheet on the bottom edge of a phone, a centred
 * window on a desktop. What it says is on top, what finishes it is at the
 * bottom, and only the middle scrolls, so the button is never below the fold.
 *
 * On a phone the handle does what a handle promises: it pulls the sheet down.
 * A short flick is enough; anything less springs back.
 *
 * Keys are the owner's: the entry sheet reads digits, a form does not. One
 * that needs only Esc hands over `onEscape`.
 */
export function Sheet({ label, head, foot, children, wide = false, unsaved = false, onClose, onDismiss = onClose, onEscape, overlay }: {
  label: string
  head: ReactNode
  foot?: ReactNode
  children: ReactNode
  wide?: boolean
  /** Pulling it away will ask first, so it does not leave before the answer. */
  unsaved?: boolean
  /** × */
  onClose: () => void
  /** A tap beside it or a pull: not as clearly meant as ×. */
  onDismiss?: () => void
  onEscape?: () => void
  /** Over everything: the question about leaving. */
  overlay?: ReactNode
}) {
  const { t } = useFinanceLang()
  const dialog = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; y: number; at: number } | null>(null)
  useDialogFocus(true, dialog)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  useEffect(() => {
    if (!onEscape) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onEscape() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onEscape])

  const pull = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (drag.current || !panel.current) return // a second finger
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { id: e.pointerId, y: e.clientY, at: e.timeStamp }
      panel.current.style.transition = 'none'
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (drag.current?.id !== e.pointerId || !panel.current) return
      const d = e.clientY - drag.current.y
      panel.current.style.transform = `translateY(${d > 0 ? d : -Math.sqrt(-d)}px)`
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const from = drag.current, el = panel.current
      if (from?.id !== e.pointerId || !el) return
      drag.current = null
      const d = e.clientY - from.y
      const away = d > 120 || (d > 16 && d / Math.max(1, e.timeStamp - from.at) > 0.4)
      el.style.transition = SETTLE
      el.style.transform = away && !unsaved ? 'translateY(100%)' : ''
      if (away) setTimeout(onDismiss, unsaved ? 0 : 160)
    },
    onPointerCancel: () => {
      drag.current = null
      if (panel.current) { panel.current.style.transition = SETTLE; panel.current.style.transform = '' }
    },
  }

  return (
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[110] flex items-end justify-center outline-none sm:items-center sm:p-6"
    >
      <div className="fixed inset-0 bg-adm-shade/75 fin-fade" onMouseDown={keepFocus} onClick={onDismiss} />

      <div
        ref={panel}
        className={`mfc-sheet relative flex max-h-[93dvh] w-full flex-col rounded-t-[28px] border-t border-adm-line bg-adm-card shadow-2xl sm:max-h-[90dvh] sm:rounded-[24px] sm:border ${wide ? 'sm:max-w-[780px]' : 'sm:max-w-[440px]'}`}
      >
        <div {...pull} className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center sm:hidden">
          <span className="h-1 w-10 rounded-full bg-adm-dim/40" />
        </div>

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-adm-line px-5 pb-4 sm:pt-5">
          <div className="min-w-0 flex-1">{head}</div>
          <IconButton icon="x" label={t('common.close')} title={undefined} onClick={onClose} className="-mr-2 -mt-1.5" />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
          {/* Fades a row cut by the edge; at the very end there is only padding under it. */}
          <div aria-hidden="true" className="pointer-events-none sticky bottom-0 -mt-5 h-5 bg-gradient-to-t from-adm-card to-transparent" />
        </div>

        {foot && <div className="shrink-0 border-t border-adm-line px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{foot}</div>}
      </div>
      {overlay}
    </div>
  )
}
