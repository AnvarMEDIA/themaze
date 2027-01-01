'use client'

import { useCallback, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDropzone } from 'react-dropzone'
import { SERVICE_SLUGS } from '@/lib/services'
import { COVER_SPECS, coverFileTarget, type CoverSlot } from '@/lib/serviceCoverSpec'
import type { ServiceCover } from '@/lib/serviceCovers'
import { useAdminLang, useSpeak } from '@/components/admin/lang'
import { Button, PAGE, PageTitle, Panel, PanelHead, TILE, cx } from '@/components/admin/ui'
import type { AdminLang, Two } from '@/lib/admin/lang'
import { checkCoverFile, fitForSending, saveCover, savedAt, uploadCover, type CoverCheck } from './coverClient'

/**
 * Admin → Услуги: every service's cover at a glance, both pictures, so a
 * missing one shows; and many pictures loaded at once, each going where its
 * name says (<slug>-d.jpg for desktop, <slug>-m.jpg for mobile).
 */

export interface CoverItem { slug: string; title: Record<AdminLang, string>; cover: ServiceCover }

type RowState = 'ready' | 'warning' | 'error' | 'uploading' | 'saved' | 'failed'
interface Row {
  id: number
  file: File
  target: { slug: string; slot: CoverSlot } | null
  check?: CoverCheck
  state: RowState
  message: string
}

function status(cover: ServiceCover): { text: Two; tone: string } {
  if (cover.coverDesktop && cover.coverMobile) return { text: ['Ready', 'Готово'], tone: 'text-adm-green-ink' }
  if (cover.coverDesktop) return { text: ['No mobile one', 'Нет мобильного'], tone: 'text-adm-yellow-ink' }
  if (cover.coverMobile) return { text: ['No desktop one', 'Нет десктопного'], tone: 'text-adm-red-ink' }
  return { text: ['No cover', 'Нет обложки'], tone: 'text-adm-red-ink' }
}

function Thumb({ url, slot, missing }: { url: string | null; slot: CoverSlot; missing: string }) {
  return (
    <div className="relative overflow-hidden rounded-adm-sm bg-adm-ink/[0.06]" style={{ aspectRatio: COVER_SPECS[slot].aspect }}>
      {url
        ? <Image src={url} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 640px) 35vw, 70vw" className="object-cover" />
        : <span className="absolute inset-0 grid place-items-center px-1 text-center text-[12px] text-adm-dim">{missing}</span>}
    </div>
  )
}

let nextId = 0

export function ServiceCoversOverview({ items }: { items: CoverItem[] }) {
  const router = useRouter()
  const { lang, say } = useAdminLang()
  const speak = useSpeak()
  const [rows, setRows] = useState<Row[]>([])
  const [phase, setPhase] = useState<'idle' | 'checking' | 'review' | 'running' | 'done'>('idle')
  const [progress, setProgress] = useState('')

  const withCover = items.filter((i) => i.cover.coverDesktop).length
  const noMobile = items.filter((i) => i.cover.coverDesktop && !i.cover.coverMobile).length
  const titleOf = (slug: string) => items.find((i) => i.slug === slug)?.title[lang] ?? slug
  const update = (id: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  const onDrop = useCallback(async (files: File[]) => {
    if (!files.length) return
    setPhase('checking')
    const targets = files.map((file) => ({ file, target: coverFileTarget(file.name, SERVICE_SLUGS) }))
    const count = new Map<string, number>()
    for (const { target } of targets) if (target) count.set(`${target.slug}:${target.slot}`, (count.get(`${target.slug}:${target.slot}`) ?? 0) + 1)
    const checked = await Promise.all(targets.map(async ({ file, target }): Promise<Row> => {
      const id = nextId++
      if (!target) return { id, file, target, state: 'error', message: speak('The name does not fit: <slug>-d.jpg for desktop or <slug>-m.jpg for mobile.', 'Имя не подходит: нужно <slug>-d.jpg (десктоп) или <slug>-m.jpg (мобайл).') }
      if ((count.get(`${target.slug}:${target.slot}`) ?? 0) > 1) return { id, file, target, state: 'error', message: speak('Two files for one place: leave one.', 'Два файла на одно место: оставьте один.') }
      try {
        const check = await checkCoverFile(file, target.slot, speak)
        return check.issues.length
          ? { id, file, target, check, state: 'warning', message: `${check.width}×${check.height} px: ${check.issues.join('; ')}` }
          : { id, file, target, check, state: 'ready', message: `${check.width}×${check.height} px` }
      } catch (err) {
        return { id, file, target, state: 'error', message: err instanceof Error ? err.message : speak('The file does not fit.', 'Файл не подходит.') }
      }
    }))
    setRows(checked)
    setPhase('review')
  }, [speak])

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: (files) => void onDrop(files),
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] },
    multiple: true,
    noClick: true,
    noKeyboard: true,
    disabled: phase === 'checking' || phase === 'running',
  })

  const usable = rows.filter((r) => r.state === 'ready' || r.state === 'warning')
  const warnings = rows.filter((r) => r.state === 'warning').length

  const run = async () => {
    setPhase('running')
    const bySlug = new Map<string, Row[]>()
    for (const r of usable) bySlug.set(r.target!.slug, [...(bySlug.get(r.target!.slug) ?? []), r])
    let done = 0
    for (const [slug, group] of Array.from(bySlug)) {
      const uploaded: Partial<Record<CoverSlot, string>> = {}
      for (const row of group) {
        done++
        setProgress(say(`Uploading ${done} of ${usable.length}: ${row.file.name}`, `Загружаем ${done} из ${usable.length}: ${row.file.name}`))
        update(row.id, { state: 'uploading', message: say('Uploading…', 'Загружаем…') })
        try {
          const file = await fitForSending(row.file, row.target!.slot, row.check!, say)
          uploaded[row.target!.slot] = (await uploadCover(slug, row.target!.slot, file, say)).url
          update(row.id, { message: say('Uploaded, saving…', 'Загружено, сохраняем…') })
        } catch (err) {
          update(row.id, { state: 'failed', message: err instanceof Error ? err.message : say('Could not upload.', 'Не удалось загрузить.') })
        }
      }
      if (!uploaded.desktop && !uploaded.mobile) continue
      // Whatever this service already has stays, except what was just replaced.
      const current = items.find((i) => i.slug === slug)!.cover
      try {
        await saveCover(slug, {
          coverDesktop: uploaded.desktop ?? current.coverDesktop,
          coverMobile: uploaded.mobile ?? current.coverMobile,
          coverAlt: current.coverAlt,
        }, say)
        for (const row of group) if (uploaded[row.target!.slot]) update(row.id, { state: 'saved', message: say('Saved', 'Сохранено') })
      } catch (err) {
        for (const row of group) if (uploaded[row.target!.slot]) update(row.id, { state: 'failed', message: err instanceof Error ? err.message : say('Could not save.', 'Не удалось сохранить.') })
      }
    }
    setProgress('')
    setPhase('done')
    router.refresh()
  }

  const reset = () => { setRows([]); setPhase('idle'); setProgress('') }
  const tone: Record<RowState, string> = {
    ready: 'text-adm-soft', warning: 'text-adm-yellow-ink', error: 'text-adm-red-ink', uploading: 'text-adm-soft', saved: 'text-adm-green-ink', failed: 'text-adm-red-ink',
  }
  const savedCount = rows.filter((r) => r.state === 'saved').length
  const failedCount = rows.filter((r) => r.state === 'failed').length

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Services', 'Услуги')}
        hint={say(`The covers of their pages: ${withCover} of ${items.length} have one`, `Обложки их страниц: есть у ${withCover} из ${items.length}`) + (noMobile > 0 ? say(`, ${noMobile} without a mobile version`, `, без мобильной версии ${noMobile}`) : '')}
      />

      {/* Many at once */}
      <section
        {...getRootProps()}
        aria-label={say('Upload many', 'Загрузить пачкой')}
        className={cx('mb-2 rounded-adm-lg p-4 transition-colors duration-150 sm:p-5', isDragActive ? 'bg-adm-card shadow-adm' : 'bg-adm-panel')}
      >
        <input {...getInputProps()} aria-label={say('Files with covers', 'Файлы обложек')} />
        <PanelHead
          title={say('Upload many', 'Загрузить пачкой')}
          hint={<span className="block max-w-3xl">
            {say('Drop all the pictures here at once, named', 'Перетащите сюда сразу все фото с именами')} <code className="text-adm-soft">&lt;slug&gt;-d.jpg</code> {say('for desktop and', 'для десктопа и')} <code className="text-adm-soft">&lt;slug&gt;-m.jpg</code> {say('for mobile: each goes to its service and is saved. The slugs:', 'для мобайла: разложим по услугам и сохраним. Слаги:')} {SERVICE_SLUGS.join(', ')}.
          </span>}
          action={phase === 'idle' || phase === 'done' ? <Button look="calm" onClick={open}>{say('Choose files', 'Выбрать файлы')}</Button> : null}
        />

        {phase === 'checking' && <p className="mt-4 text-[13px] text-adm-soft">{say('Checking the files…', 'Проверяем файлы…')}</p>}

        {rows.length > 0 && phase !== 'checking' && (
          <div className="mt-4" onClick={(e) => e.stopPropagation()}>
            <ul className="space-y-[3px]">
              {rows.map((r) => (
                <li key={r.id} className={cx(TILE, 'flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2.5 text-[13px]')}>
                  <span className="min-w-0 max-w-full truncate text-adm-ink">{r.file.name}</span>
                  {r.target && <span className="text-adm-dim">→ {titleOf(r.target.slug)} · {say(...COVER_SPECS[r.target.slot].label)}</span>}
                  <span className={cx('basis-full sm:basis-auto', tone[r.state])}>{r.message}</span>
                </li>
              ))}
            </ul>

            {phase === 'review' && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {usable.length > 0 && (
                  <Button onClick={() => void run()}>
                    {warnings ? say(`Upload anyway (${usable.length})`, `Загрузить всё равно (${usable.length})`) : say(`Upload (${usable.length})`, `Загрузить (${usable.length})`)}
                  </Button>
                )}
                <Button look="quiet" onClick={reset}>{say('Cancel', 'Отмена')}</Button>
                {warnings > 0 && (
                  <p className="text-[12px] text-adm-yellow-ink">
                    {say(`${warnings} off the size: the site crops them from the centre.`, `${warnings} не по размеру: на сайте их обрежет по центру.`)}
                  </p>
                )}
              </div>
            )}
            {phase === 'running' && <p role="status" className="mt-4 text-[13px] text-adm-soft">{progress}</p>}
            {phase === 'done' && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <p role="status" className={cx('text-[13px]', failedCount ? 'text-adm-red-ink' : 'text-adm-green-ink')}>
                  {say(`Pictures saved: ${savedCount}`, `Сохранено фото: ${savedCount}`)}{failedCount ? say(` · failed: ${failedCount}`, ` · не получилось: ${failedCount}`) : ''}
                </p>
                <Button look="calm" onClick={reset}>{say('Done', 'Готово')}</Button>
              </div>
            )}
          </div>
        )}
      </section>

      <Panel>
        <ul className="grid gap-[3px] sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ slug, title, cover }) => {
            const s = status(cover)
            return (
              <li key={slug} className="min-w-0">
                <Link href={`/admin/services/${slug}`} className={cx(TILE, 'flex h-full flex-col p-4 transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]')}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[16px] text-adm-ink">{title[lang]}</span>
                    <span className={cx('shrink-0 text-[12px]', s.tone)}>{say(...s.text)}</span>
                  </span>
                  <span className="mt-3 grid grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)] items-end gap-[3px]">
                    <Thumb url={cover.coverDesktop} slot="desktop" missing={say('no picture', 'нет фото')} />
                    <Thumb url={cover.coverMobile} slot="mobile" missing={cover.coverDesktop ? say('desktop one', 'десктоп') : say('none', 'нет')} />
                  </span>
                  <span className="mt-2.5 text-[12px] text-adm-dim">{cover.coverUpdatedAt ? say(`saved ${savedAt(cover.coverUpdatedAt, lang)}`, `сохранено ${savedAt(cover.coverUpdatedAt, lang)}`) : slug}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </Panel>
    </div>
  )
}
