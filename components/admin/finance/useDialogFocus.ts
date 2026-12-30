import { useEffect, type RefObject } from 'react'

const REACHABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'

/**
 * The keyboard belongs to a dialog while it is open: focus moves into it, Tab
 * goes round inside it, and on closing it returns to where it was.
 *
 * The dialog itself takes the focus (it needs tabIndex -1), not its first
 * field: on a phone that would pull the keyboard over the form.
 */
export function useDialogFocus(open: boolean, dialog: RefObject<HTMLElement>) {
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    dialog.current?.focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      const root = dialog.current
      if (e.key !== 'Tab' || !root) return
      // A question asked on top ("leave without saving?") is answered first.
      const within = root.querySelector('[role=alertdialog]') ?? root
      const stops = [...within.querySelectorAll<HTMLElement>(REACHABLE)].filter((el) => el.offsetParent !== null || el.getClientRects().length > 0)
      if (stops.length === 0) return
      const at = stops.indexOf(document.activeElement as HTMLElement)
      const edge = e.shiftKey ? at <= 0 : at === -1 || at === stops.length - 1
      if (!edge) return
      e.preventDefault()
      stops[e.shiftKey ? stops.length - 1 : 0].focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus({ preventScroll: true })
    }
  }, [open, dialog])
}
