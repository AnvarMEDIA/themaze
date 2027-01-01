'use client'

import { useSay } from '@/components/admin/lang'
import { Button, Icon, TILE, cx } from '@/components/admin/ui'
import { useRef, useState } from 'react'
import toast from 'react-hot-toast'

interface Row {
  slug:      string
  added:     boolean
  name:      string
  languages: string[]
}

async function send(posts: unknown, dry: boolean): Promise<Row[]> {
  const res = await fetch(`/api/insights/import${dry ? '?dry=1' : ''}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(posts),
  })
  const data = await res.json() as { error?: string; posts?: Row[] }
  if (!res.ok || !data.posts) throw new Error(data.error)
  return data.posts
}

/**
 * Brings in drafts from a JSON file. Choosing the file writes nothing: it
 * shows what would be added, and the button under the list does it.
 */
export function ImportPosts({ onDone }: { onDone: () => void }) {
  const say = useSay()
  const input = useRef<HTMLInputElement>(null)
  const [posts, setPosts] = useState<unknown>(null)
  const [rows, setRows]   = useState<Row[] | null>(null)
  const [busy, setBusy]   = useState(false)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (err) {
      toast.error(err instanceof SyntaxError ? say('This is not a JSON file', 'Это не файл JSON') : (err instanceof Error && err.message) || say('Could not add the drafts', 'Не удалось добавить черновики'))
    } finally {
      setBusy(false)
    }
  }

  const close = () => { setRows(null); setPosts(null) }

  const choose = (file: File | undefined) => file && run(async () => {
    const parsed: unknown = JSON.parse(await file.text())
    setRows(await send(parsed, true))
    setPosts(parsed)
  })

  const add = () => run(async () => {
    const done = await send(posts, false)
    const n = done.filter((r) => r.added).length
    toast.success(say(`${n} ${n === 1 ? 'draft' : 'drafts'} added`, `Добавлено черновиков: ${n}`))
    close()
    onDone()
  })

  const fresh = rows?.filter((r) => r.added).length ?? 0

  return (
    <div className="relative">
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label={say('JSON file with drafts', 'Файл JSON с черновиками')}
        onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }}
      />
      <Button look="pill" disabled={busy} onClick={() => input.current?.click()}><Icon name="download-simple" size={15} />{say('Import', 'Импорт')}</Button>

      {rows && (
        <div
          role="dialog"
          aria-label={say('Import drafts', 'Импорт черновиков')}
          className="fixed inset-x-3 top-20 z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-adm-lg bg-adm-panel p-5 shadow-adm-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[26rem]"
        >
          <p className="text-[18px] font-light text-adm-ink">
            {fresh ? say(`${fresh} to add as drafts`, `Добавим черновиков: ${fresh}`) : say('Nothing new in this file', 'В этом файле нет нового')}
          </p>
          <p className="mt-1 text-[12px] text-adm-dim">{say('Nothing is written yet. The site shows only published posts.', 'Пока ничего не записано. На сайте видны только опубликованные статьи.')}</p>
          <ul className="mt-4 space-y-[3px]">
            {rows.map((r) => (
              <li key={r.slug} className={cx(TILE, 'px-4 py-3 text-[14px]', r.added ? 'text-adm-ink' : 'text-adm-dim')}>
                {r.name}
                <span className="block text-[12px] text-adm-dim">
                  /{r.slug} · {r.languages.join(', ').toUpperCase() || say('no text yet', 'текста пока нет')}{r.added ? '' : say(' · already here, skipped', ' · уже есть, пропустим')}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            {fresh > 0 && <Button disabled={busy} onClick={() => void add()}>{say('Add drafts', 'Добавить черновики')}</Button>}
            <Button look="quiet" onClick={close}>{fresh > 0 ? say('Cancel', 'Отмена') : say('Close', 'Закрыть')}</Button>
          </div>
        </div>
      )}
    </div>
  )
}
