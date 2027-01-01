'use client'

import { useCallback, useState } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { useAdminLang, useSpeak } from '@/components/admin/lang'
import { Button, Notice, cx } from '@/components/admin/ui'
import { COVER_SPECS, type CoverSlot as Slot } from '@/lib/serviceCoverSpec'
import { checkCoverFile, fitForSending, uploadCover, type CoverCheck, type UploadedCover } from './coverClient'

/**
 * One of a cover's two pictures (Admin → Услуги → <service>): the picture
 * in its frame (2.33:1 or 4:3, as the page shows it), dropped or chosen,
 * replaced or removed. A picture off the recommended size is described with
 * its own numbers and goes on only when the admin says so. What is uploaded
 * here waits for «Сохранить».
 */

export function CoverSlot({ slug, slot, url, unsaved, note, onUploaded, onRemove, onBusyChange }: {
  slug: string
  slot: Slot
  /** The picture shown: saved, or uploaded and waiting for «Сохранить». */
  url: string | null
  /** Shown when the picture differs from the saved one. */
  unsaved: string | null
  /** What having (or not having) this picture means for the page. */
  note?: string
  onUploaded: (uploaded: UploadedCover) => void
  onRemove: () => void
  /** While a picture is being checked or sent, the cover is not to be saved. */
  onBusyChange?: (busy: boolean) => void
}) {
  const { say, locale } = useAdminLang()
  const speak = useSpeak()
  const spec = COVER_SPECS[slot]
  const name = say(...spec.label)
  const num = (n: number) => n.toLocaleString(locale)
  const [busy, setBusyState] = useState<'checking' | 'uploading' | null>(null)
  const setBusy = useCallback((next: 'checking' | 'uploading' | null) => {
    setBusyState(next)
    onBusyChange?.(next !== null)
  }, [onBusyChange])
  const [error, setError] = useState('')
  // A picture off the recommended size, held until the admin decides.
  const [pending, setPending] = useState<{ file: File; check: CoverCheck } | null>(null)

  const send = useCallback(async (file: File, check: CoverCheck) => {
    setPending(null)
    setBusy('uploading')
    try {
      const ready = await fitForSending(file, slot, check, speak)
      onUploaded(await uploadCover(slug, slot, ready, speak))
    } catch (err) {
      setError(err instanceof Error ? err.message : speak('Could not upload.', 'Не удалось загрузить.'))
    } finally {
      setBusy(null)
    }
  }, [slug, slot, onUploaded, setBusy, speak])

  const take = useCallback(async (file: File) => {
    setError('')
    setPending(null)
    setBusy('checking')
    let check: CoverCheck
    try {
      check = await checkCoverFile(file, slot, speak)
    } catch (err) {
      setBusy(null)
      setError(err instanceof Error ? err.message : speak('The file does not fit.', 'Файл не подходит.'))
      return
    }
    setBusy(null)
    if (check.issues.length) setPending({ file, check })
    else void send(file, check)
  }, [slot, send, setBusy, speak])

  const onDrop = useCallback((accepted: File[], rejected: FileRejection[]) => {
    if (accepted[0]) void take(accepted[0])
    else if (rejected[0]) setError(speak('One JPG, PNG or WebP file is needed.', 'Нужен JPG, PNG или WebP, один файл.'))
  }, [take, speak])

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] },
    multiple: false,
    noClick: true,
    noKeyboard: true,
    disabled: !!busy,
  })

  const remove = () => {
    if (window.confirm(say(`Remove the “${name}” picture? It leaves the site after “Save”.`, `Удалить фото «${name}»? С сайта оно уйдёт после «Сохранить».`))) {
      setError('')
      setPending(null)
      onRemove()
    }
  }

  return (
    <section aria-label={name} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[15px] text-adm-ink">{name}</h3>
        <p className="text-[12px] tabular-nums text-adm-dim">{spec.width}×{spec.height} px · {say(...spec.ratioLabel)}</p>
      </div>

      {/* The frame is the drop target, filled or not. */}
      <div
        {...getRootProps()}
        className={cx('relative overflow-hidden rounded-adm transition-colors duration-150', isDragActive ? 'bg-adm-pill' : 'bg-adm-ink/[0.06]')}
        style={{ aspectRatio: spec.aspect }}
      >
        <input {...getInputProps()} aria-label={say(`File: ${name}`, `Файл: ${name}`)} />
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center">
            <p className="text-[13px] text-adm-soft">{say('Drop a picture here', 'Перетащите фото сюда')}</p>
            <p className="text-[12px] text-adm-dim">{say('JPG, PNG or WebP up to 8 MB', 'JPG, PNG или WebP, до 8 МБ')}</p>
          </div>
        )}
        {(isDragActive || busy) && (
          <div className="absolute inset-0 grid place-items-center bg-adm-page/75 text-[13px] font-medium text-adm-ink">
            {busy === 'uploading' ? say('Uploading…', 'Загружаем и обрабатываем…') : busy === 'checking' ? say('Checking…', 'Проверяем…') : say('Let go to upload', 'Отпустите, чтобы загрузить')}
          </div>
        )}
      </div>

      {pending && (
        <div role="alert">
          <Notice className="!mb-0" action={<span className="flex flex-wrap gap-2">
            <Button onClick={() => void send(pending.file, pending.check)}>{say('Upload anyway', 'Загрузить всё равно')}</Button>
            <Button look="quiet" onClick={() => setPending(null)}>{say('Cancel', 'Отмена')}</Button>
          </span>}>
            {say(`The picture is ${num(pending.check.width)}×${num(pending.check.height)} px, off the size`, `Фото ${num(pending.check.width)}×${num(pending.check.height)} px не по размеру`)}
            <span className="mt-1 block text-[12px] text-adm-soft">
              {pending.check.issues.map((issue) => <span key={issue} className="block">{issue}</span>)}
              {say('It fills the frame on the site all the same, cropped from the centre.', 'На сайте оно всё равно заполнит рамку, обрезанное по центру.')}
            </span>
          </Notice>
        </div>
      )}

      {error && <p role="alert" className="text-[13px] text-adm-red-ink">{error}</p>}

      {/* While a picture off its size waits for a decision, only its own two buttons are offered. */}
      <div className={cx('flex flex-wrap items-center gap-2', pending && 'hidden')}>
        {url ? (
          <>
            <Button look="calm" onClick={open} disabled={!!busy}>{say('Replace', 'Заменить')}</Button>
            <Button look="danger" onClick={remove} disabled={!!busy}>{say('Remove', 'Удалить')}</Button>
          </>
        ) : (
          <Button look="calm" onClick={open} disabled={!!busy}>{say('Upload', 'Загрузить')}</Button>
        )}
        {unsaved && <span className="text-[12px] text-adm-red-ink">{unsaved}</span>}
      </div>
      {note && <p className="text-[12px] leading-relaxed text-adm-dim">{note}</p>}
    </section>
  )
}
