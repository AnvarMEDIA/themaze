'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import type { RestorePreview, StoredCopy } from '@/lib/finance/backup'
import { formatSiteTime } from '@/lib/siteTime'
import { Button, Icon, Panel, PanelHead, TILE, TILES, button } from '../ui'
import { send, unlockHref } from './access'
import { useFinanceLang } from './lang'

interface Copies { lastNightly: string | null; copies: StoredCopy[] }

/** Which copy: one on the server, or the contents of a file from this computer. */
type Source = { copy: string } | { file: unknown }
interface Look { source: Source; name: string; preview: RestorePreview }

/** Shown before "show all". */
const FIRST = 5
/** A nightly copy older than this means the nights are being missed. */
const OLD_AFTER = 48 * 60 * 60 * 1000

const ask = (body: object) => send('/api/finance/backup/restore', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/**
 * The nightly copies of Finance and MFC: take one away, or put one back.
 * Putting back is always two steps, what will change and then the change, and
 * the data as it was is saved first (lib/finance/backup).
 */
export function BackupCard({ onRestored }: { onRestored: () => void }) {
  const { t, locale } = useFinanceLang()
  const [stored, setStored] = useState<Copies | 'failed' | null>(null)
  const [all, setAll] = useState(false)
  const [look, setLook] = useState<Look | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/finance/backup/copies', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      setStored((await res.json()) as Copies)
    } catch {
      setStored('failed')
    }
  }, [])
  useEffect(() => { load() }, [load])

  // The panel opens under the list, which on a phone is below the screen.
  useEffect(() => { if (look) panel.current?.scrollIntoView({ block: 'nearest' }) }, [look])

  const when = (iso: string) => formatSiteTime(iso, locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  const compare = async (source: Source, name: string) => {
    setBusy('copy' in source ? source.copy : 'file')
    setLook(null)
    try {
      const res = await ask(source)
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (res.status === 400) { toast.error(t('bk.badFile')); return }
      if (!res.ok) { toast.error(t('bk.fail')); return }
      setLook({ source, name, preview: (await res.json()) as RestorePreview })
    } catch {
      toast.error(t('bk.fail'))
    } finally {
      setBusy(null)
    }
  }

  const pick = async (file: File | undefined) => {
    if (picker.current) picker.current.value = '' // so the same file can be picked again
    if (!file) return
    let contents: unknown
    try {
      contents = JSON.parse(await file.text())
    } catch {
      toast.error(t('bk.badFile'))
      return
    }
    await compare({ file: contents }, file.name)
  }

  const restore = async ({ source, name, preview }: Look) => {
    setBusy('restore')
    try {
      const res = await ask({ ...source, state: preview.state })
      if (res.status === 401) { window.location.href = unlockHref(); return }
      const { error } = (await res.json().catch(() => ({}))) as { error?: string }
      if (res.ok) {
        toast.success(t('bk.done'))
        setLook(null)
        onRestored()
      } else if (error === 'moved-on' || error === 'incomplete') {
        toast.error(t(error === 'moved-on' ? 'bk.movedOn' : 'bk.incomplete'))
        await compare(source, name)
      } else {
        toast.error(t('bk.unknown'))
      }
    } catch {
      toast.error(t('bk.unknown'))
    } finally {
      setBusy(null)
    }
    await load()
  }

  const listed = stored && stored !== 'failed' ? stored : null
  const old = !!listed?.lastNightly && Date.now() - Date.parse(listed.lastNightly) > OLD_AFTER
  const same = look?.preview.changes.every((c) => c.added + c.removed + c.changed === 0)

  return (
    <Panel>
      <PanelHead title={t('set.backup')} />
      <p className="mt-2 text-[13px] leading-relaxed text-adm-dim">{t('set.backupBody')}</p>

      {listed && (
        <p className={`mt-3 text-[13px] ${!listed.lastNightly || old ? 'text-adm-yellow-ink' : 'text-adm-green-ink'}`}>
          {!listed.lastNightly
            ? t('bk.noNightly')
            : t(old ? 'bk.stale' : 'bk.lastNightly', { when: when(listed.lastNightly) })}
        </p>
      )}
      {stored === 'failed' && (
        <p className="mt-3 text-[13px] text-adm-yellow-ink">
          {t('bk.loadFail')}{' '}
          <button type="button" onClick={() => { setStored(null); load() }} className="underline underline-offset-2">{t('load.retry')}</button>
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <a href="/api/finance/backup" className={button('calm')}><Icon name="download-simple" size={15} />{t('set.backupBtn')}</a>
        <Button look="calm" onClick={() => picker.current?.click()} disabled={busy !== null}><Icon name="upload-simple" size={15} />{t('bk.fromFile')}</Button>
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          aria-label={t('bk.fromFile')}
          onChange={(e) => pick(e.target.files?.[0])}
          className="hidden"
        />
      </div>

      {listed && listed.copies.length > 0 && (
        <>
          <h3 className="mb-2 mt-6 text-[13px] font-medium text-adm-soft">{t('bk.stored')}</h3>
          <ul className={TILES}>
            {(all ? listed.copies : listed.copies.slice(0, FIRST)).map((c) => (
              <li key={c.name} className={`${TILE} flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5`}>
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block text-[14px] tabular-nums text-adm-ink">{when(c.at)}</span>
                  <span className="block text-[12px] text-adm-dim">{t(`bk.r.${c.reason}`)}</span>
                </span>
                <span className="flex gap-1">
                  <a href={`/api/finance/backup?copy=${encodeURIComponent(c.name)}`} className={button('calm', '!px-3 text-[13px]')}>{t('bk.download')}</a>
                  <Button look="calm" onClick={() => compare({ copy: c.name }, when(c.at))} disabled={busy !== null} className="!px-3 text-[13px]">
                    {busy === c.name ? t('bk.looking') : t('bk.look')}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          {!all && listed.copies.length > FIRST && (
            <Button look="quiet" onClick={() => setAll(true)} className="mt-1 w-full text-[13px]">{t('bk.showAll', { n: listed.copies.length })}</Button>
          )}
        </>
      )}

      {look && (
        <div ref={panel} role="region" aria-label={t('bk.previewTitle')} className={`${TILE} adm-glow-yellow mt-4 p-4`}>
          <h3 className="text-[16px] font-light text-adm-ink">{t('bk.previewTitle')}</h3>
          <p className="mt-0.5 break-words text-[12px] text-adm-soft">{t('bk.previewFrom', { name: look.name })}</p>
          {same ? <p className="mt-3 text-[13px] text-adm-green-ink">{t('bk.same')}</p> : (
            <>
              <ul className="mt-3 space-y-2">
                {look.preview.changes.map((c) => (
                  <li key={c.section} className="flex flex-wrap items-baseline justify-between gap-x-4 text-[14px]">
                    <span className="text-adm-ink">
                      {t(`bk.s.${c.section}`)}
                      {c.section !== 'settings' && (
                        <span className="text-[12px] text-adm-dim tabular-nums">
                          {' · '}{c.now === c.inCopy ? c.now : t('bk.nowToCopy', { now: c.now, copy: c.inCopy })}
                        </span>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-[12px] tabular-nums">
                      {c.added > 0 && <span className="text-adm-green-ink">{t('bk.added', { n: c.added })}</span>}
                      {c.changed > 0 && <span className="text-adm-yellow-ink">{t('bk.changed', { n: c.changed })}</span>}
                      {c.removed > 0 && <span className="text-adm-red-ink">{t('bk.removed', { n: c.removed })}</span>}
                      {c.added + c.changed + c.removed === 0 && <span className="text-adm-dim">{t('bk.unchanged')}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              {!look.preview.changes.some((c) => c.section === 'expenses') && <p className="mt-3 text-[12px] text-adm-soft">{t('bk.noMfc')}</p>}
              <p className="mt-3 text-[12px] leading-snug text-adm-soft">{t('bk.safety')}</p>
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {!same && <Button onClick={() => restore(look)} disabled={busy !== null}>{busy === 'restore' ? t('bk.restoring') : t('bk.restore')}</Button>}
            <Button look="calm" onClick={() => setLook(null)} disabled={busy !== null}>{t('common.cancel')}</Button>
          </div>
        </div>
      )}
    </Panel>
  )
}
