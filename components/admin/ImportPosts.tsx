'use client'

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
  if (!res.ok || !data.posts) throw new Error(data.error ?? 'Import failed')
  return data.posts
}

/**
 * Brings in drafts from a JSON file. Choosing the file writes nothing: it
 * shows what would be added, and the button under the list does it.
 */
export function ImportPosts({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [posts, setPosts] = useState<unknown>(null)
  const [rows, setRows]   = useState<Row[] | null>(null)
  const [busy, setBusy]   = useState(false)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (err) {
      toast.error(err instanceof SyntaxError ? 'This is not a JSON file' : err instanceof Error ? err.message : 'Import failed')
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
    toast.success(`${done.filter((r) => r.added).length} drafts added`)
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
        aria-label="JSON file with drafts"
        onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="px-4 py-2.5 rounded-lg border border-[#252525] text-sm text-[#888] hover:border-[#444] hover:text-white transition-[color,border-color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-50"
      >
        Import
      </button>

      {rows && (
        <div
          role="dialog"
          aria-label="Import drafts"
          className="fixed inset-x-4 top-20 z-20 max-h-[calc(100dvh-6rem)] overflow-y-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[26rem] rounded-xl border border-[#252525] bg-[#0D0D0D] p-5 shadow-2xl"
        >
          <p className="text-sm font-semibold text-white">
            {fresh ? `${fresh} will be added as drafts` : 'Nothing new in this file'}
          </p>
          <p className="mt-1 text-xs text-[#777]">Nothing is written yet. The site shows only published posts.</p>
          <ul className="mt-4 space-y-3">
            {rows.map((r) => (
              <li key={r.slug} className="text-sm">
                <span className={r.added ? 'text-white' : 'text-[#666]'}>{r.name}</span>
                <span className="block text-xs text-[#666]">
                  /{r.slug} · {r.languages.join(', ').toUpperCase() || 'no text yet'}{r.added ? '' : ' · already here, skipped'}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-3">
            {fresh > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void add()}
                className="px-4 py-2 rounded-lg bg-[#C8FF47] text-sm font-bold text-[#0A0A0A] hover:bg-[#F0EEE6] transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-50"
              >
                Add drafts
              </button>
            )}
            <button
              type="button"
              onClick={close}
              className="px-4 py-2 rounded-lg text-sm text-[#888] hover:text-white transition-[color,transform] duration-150 ease-out active:scale-[0.97]"
            >
              {fresh > 0 ? 'Cancel' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
