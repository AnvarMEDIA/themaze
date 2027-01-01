'use client'

import toast, { type ToastPosition } from 'react-hot-toast'
import { tone } from '@/lib/admin/theme'

interface UndoOptions {
  message:   string
  undoLabel: string
  /** What it says once the item is back, and when it could not be put back. */
  doneLabel: string
  failLabel: string
  /** Called when the user clicks Undo. Should restore the item. */
  onUndo:    () => Promise<void> | void
  /** How long the user has to undo, in ms. Default: 8000. */
  duration?: number
  /** Where, if not where the other toasts are. */
  position?: ToastPosition
}

/**
 * Shows a toast with an "Undo" button in it.
 *
 * The toast is dismissable and self-closes after `duration` ms. Clicking
 * Undo calls onUndo and closes the toast immediately. Designed for use
 * after soft-delete operations where the backend keeps the row and can
 * restore it.
 */
export function showUndoToast({
  message, undoLabel, doneLabel, failLabel, onUndo, duration = 8000, position,
}: UndoOptions) {
  const id = toast.custom(
    (t) => (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          background: tone('ink'),
          color: tone('page'),
          borderRadius: 16,
          padding: '6px 6px 6px 18px',
          boxShadow: `0 24px 60px -12px ${tone('shade', 0.35)}`,
          opacity: t.visible ? 1 : 0,
          transition: 'opacity 200ms ease-out',
        }}
      >
        <span style={{ fontSize: 14 }}>{message}</span>
        <button
          type="button"
          className="transition-transform duration-150 ease-out active:scale-[0.97]"
          onClick={async () => {
            toast.dismiss(t.id)
            try {
              await onUndo()
              toast.success(doneLabel)
            } catch {
              toast.error(failLabel)
            }
          }}
          style={{
            minHeight: 40,
            padding: '0 16px',
            borderRadius: 12,
            background: tone('red'),
            color: tone('on-red'),
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          {undoLabel}
        </button>
      </div>
    ),
    { duration, position },
  )
  return id
}
