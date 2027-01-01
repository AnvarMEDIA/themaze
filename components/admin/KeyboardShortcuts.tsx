'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { tinykeys } from 'tinykeys'
import { useDialogFocus } from '@/components/admin/finance/useDialogFocus'
import { useSay } from '@/components/admin/lang'
import { IconButton, TILE, cx } from '@/components/admin/ui'
import type { Two } from '@/lib/admin/lang'

interface Shortcut {
  keys:        string | string[]
  label:       Two
  description: Two
  action:     (ctx: { router: ReturnType<typeof useRouter>; setHelpOpen: (v: boolean) => void }) => void
}

const SHORTCUTS: Shortcut[] = [
  { keys: '/',                label: ['/', '/'], description: ['Search', 'Поиск'],         action: () => focusSearch() },
  { keys: 'g p',              label: ['g then p', 'g, потом p'], description: ['Projects', 'Проекты'],       action: ({ router }) => router.push('/login/projects') },
  { keys: 'g i',              label: ['g then i', 'g, потом i'], description: ['Insights', 'Статьи'],       action: ({ router }) => router.push('/login/insights') },
  { keys: 'g c',              label: ['g then c', 'g, потом c'], description: ['Inquiries', 'Заявки'],      action: ({ router }) => router.push('/login/inquiries') },
  { keys: 'g t',              label: ['g then t', 'g, потом t'], description: ['Team', 'Команда'],           action: ({ router }) => router.push('/login/team') },
  { keys: 'g r',              label: ['g then r', 'g, потом r'], description: ['Testimonials', 'Отзывы'],   action: ({ router }) => router.push('/login/testimonials') },
  { keys: 'g a',              label: ['g then a', 'g, потом a'], description: ['Partners', 'Партнёры'],       action: ({ router }) => router.push('/login/partners') },
  { keys: 'g s',              label: ['g then s', 'g, потом s'], description: ['Settings', 'Настройки'],       action: ({ router }) => router.push('/login/settings') },
  { keys: 'g h',              label: ['g then h', 'g, потом h'], description: ['Home', 'Главная'],      action: ({ router }) => router.push('/login') },
  { keys: 'n p',              label: ['n then p', 'n, потом p'], description: ['New project', 'Новый проект'],          action: ({ router }) => router.push('/login/projects/new') },
  { keys: 'n i',              label: ['n then i', 'n, потом i'], description: ['New post', 'Новая статья'],     action: ({ router }) => router.push('/login/insights/new') },
  { keys: '?',                label: ['?', '?'], description: ['This list', 'Этот список'],   action: ({ setHelpOpen }) => setHelpOpen(true) },
  { keys: 'Shift+?',          label: ['Shift+?', 'Shift+?'], description: ['This list', 'Этот список'],   action: ({ setHelpOpen }) => setHelpOpen(true) },
]

function focusSearch() {
  const field = document.querySelector<HTMLInputElement>('input[type="search"]')
  field?.focus()
  field?.select()
}

export function KeyboardShortcuts() {
  const router = useRouter()
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    const map: Record<string, (e: KeyboardEvent) => void> = {}

    for (const s of SHORTCUTS) {
      const keyList = Array.isArray(s.keys) ? s.keys : [s.keys]
      for (const k of keyList) {
        map[k] = (e: KeyboardEvent) => {
          // Skip if typing in a form field unless the shortcut is "/",
          // which should focus-switch from anywhere.
          const target = e.target as HTMLElement | null
          const typing = target && (
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable
          )
          if (typing && k !== '/' && k !== '?' && k !== 'Shift+?') return
          e.preventDefault()
          s.action({ router, setHelpOpen })
        }
      }
    }

    // Escape closes the help modal when open.
    map['Escape'] = () => setHelpOpen(false)

    const unbind = tinykeys(window, map)
    return () => unbind()
  }, [router])

  const close = useCallback(() => setHelpOpen(false), [])

  return helpOpen ? <Help onClose={close} /> : null
}

// Opened from the keyboard, so it is there at once: nothing is animated.
function Help({ onClose }: { onClose: () => void }) {
  const say = useSay()
  const box = useRef<HTMLDivElement>(null)
  useDialogFocus(true, box)
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-adm-shade/40 p-3" onClick={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={say('Keyboard shortcuts', 'Горячие клавиши')}
        tabIndex={-1}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-adm-lg bg-adm-panel p-4 shadow-adm-lg outline-none sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink">{say('Keyboard shortcuts', 'Горячие клавиши')}</h2>
          <IconButton icon="x" label={say('Close', 'Закрыть')} onClick={onClose} />
        </div>
        <ul className="space-y-[3px]">
          {SHORTCUTS.filter((s, i, all) => all.findIndex((x) => x.description === s.description || x.description[0] === s.description[0]) === i).map((s) => (
            <li key={s.description[0]} className={cx(TILE, 'flex items-center justify-between gap-3 px-4 py-2.5 text-[14px] text-adm-ink')}>
              {say(...s.description)}
              <kbd className="rounded-[8px] bg-adm-ink/[0.06] px-2 py-1 font-sans text-[12px] text-adm-soft">{say(...s.label)}</kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
