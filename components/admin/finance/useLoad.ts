'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { unlockHref } from './access'
import { useFinanceLang } from './lang'

export type LoadState = 'loading' | 'ready' | 'missing' | 'failed'

/**
 * Loads what a screen shows, and says how that went: a screen must never draw
 * an answer that did not come, neither as empty books nor as an endless
 * skeleton. `take` gets the answers in the order of `urls`; null means the
 * screen does not know yet what to ask for.
 *
 * A failed refresh of what is on the screen already leaves it there and says
 * so. A failed first load, or another period, gives 'failed': the old figures
 * would stand under the new heading.
 */
export function useLoad<T extends unknown[]>(urls: string[] | null, take: (...answers: T) => void) {
  const router = useRouter()
  const { t } = useFinanceLang()
  const [state, setState] = useState<LoadState>('loading')
  const key = urls?.join('\n') ?? ''
  const shown = useRef('')
  const turn = useRef(0)
  const now = useRef({ take, t })
  now.current = { take, t }

  const load = useCallback(async () => {
    if (!key) return
    const mine = ++turn.current
    // Answers come back in any order: an earlier question's must not win.
    const late = () => mine !== turn.current
    setState((s) => (s === 'ready' ? s : 'loading'))
    try {
      const got = await Promise.all(key.split('\n').map((url) => fetch(url, { cache: 'no-store' })))
      if (late()) return
      if (got.some((r) => r.status === 401)) { router.push(unlockHref()); return }
      if (got.some((r) => r.status === 404)) { setState('missing'); return }
      if (!got.every((r) => r.ok)) throw new Error('not loaded')
      const answers = await Promise.all(got.map((r) => r.json()))
      if (late()) return
      now.current.take(...(answers as T))
      shown.current = key
      setState('ready')
    } catch {
      if (late()) return
      const stale = shown.current === key
      if (stale) toast.error(now.current.t('load.stale'))
      setState(stale ? 'ready' : 'failed')
    }
  }, [key, router])

  useEffect(() => {
    load()
    return () => { turn.current += 1 }
  }, [load])

  return { state, load }
}
