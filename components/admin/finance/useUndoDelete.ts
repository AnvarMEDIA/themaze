'use client'

import { useCallback } from 'react'
import { showUndoToast } from '../UndoToast'
import { useFinanceLang } from './lang'

/**
 * "Deleted. Undo", from the answer of any finance DELETE: it carries the id
 * the row can be put back by (lib/finance/trash). `reload` shows it again.
 */
export function useUndoDelete() {
  const { t } = useFinanceLang()
  return useCallback(async (res: Response, reload: () => unknown) => {
    const { undo } = (await res.json()) as { undo: string }
    showUndoToast({
      message: t('toast.deleted'),
      // In the corner it would sit on MFC's add button for as long as it stays.
      position: 'bottom-center',
      undoLabel: t('toast.undo'),
      doneLabel: t('toast.undone'),
      failLabel: t('toast.undoFail'),
      onUndo: async () => {
        const back = await fetch('/api/finance/undo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: undo }),
        })
        if (!back.ok) throw new Error('not put back')
        void reload()
      },
    })
  }, [t])
}
