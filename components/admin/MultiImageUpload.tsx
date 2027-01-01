'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { DropZone, FIELD, IconButton, Labelled, cx } from '@/components/admin/ui'
import { useCallback, useState } from 'react'
import { useDropzone }           from 'react-dropzone'
import Image                     from 'next/image'
import toast                     from 'react-hot-toast'
import { compressImage }         from '@/lib/compressImage'

interface Props {
  label: string
  values: string[]
  onChange: (urls: string[]) => void
}

export function MultiImageUpload({ label, values, onChange }: Props) {
  const say = useSay()
  const speak = useSpeak()
  const [uploading, setUploading] = useState(false)

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (!acceptedFiles.length) return
      setUploading(true)
      const results = await Promise.allSettled(
        acceptedFiles.map(async (original) => {
          const file = await compressImage(original)
          const formData = new FormData()
          formData.append('file', file)
          const res  = await fetch('/api/upload', { method: 'POST', body: formData })
          const data = await res.json() as { url?: string; error?: string }
          if (!res.ok || !data.url) throw new Error(data.error ?? speak(`Not uploaded: ${original.name}`, `Не загрузилось: ${original.name}`))
          return data.url
        })
      )

      const uploaded = results.flatMap((r) => {
        if (r.status === 'fulfilled') return [r.value]
        toast.error(r.reason instanceof Error ? r.reason.message : speak('Upload failed', 'Не удалось загрузить'))
        return []
      })

      if (uploaded.length) {
        onChange([...values, ...uploaded])
        toast.success(speak(`Pictures uploaded: ${uploaded.length}`, `Загружено картинок: ${uploaded.length}`))
      }
      setUploading(false)
    },
    [values, onChange, speak])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.avif'] },
    maxSize: 10 * 1024 * 1024,
    multiple: true,
  })

  const remove = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx))
  }

  return (
    <Labelled label={label} group>
      {values.length > 0 && (
        <div className="mb-[3px] grid grid-cols-2 gap-[3px] sm:grid-cols-3 lg:grid-cols-4">
          {values.map((url, i) => (
            <div key={i} className="relative aspect-[4/3] overflow-hidden rounded-adm bg-adm-card">
              <Image src={url} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
              <span className="absolute left-2 top-2 rounded-[8px] bg-adm-pill px-2 py-0.5 text-[12px] tabular-nums text-adm-ink">{i + 1}</span>
              <IconButton icon="trash" label={say(`Remove picture ${i + 1}`, `Удалить картинку ${i + 1}`)} onClick={() => remove(i)} className="absolute right-2 top-2 !h-9 !w-9 !bg-adm-pill !text-adm-ink" />
            </div>
          ))}
        </div>
      )}
      <DropZone {...getRootProps()} active={isDragActive}>
        <input {...getInputProps()} aria-label={label} />
        {uploading
          ? say('Uploading…', 'Загружаю…')
          : isDragActive
            ? say('Let go to upload', 'Отпустите, чтобы загрузить')
            : say('Drop pictures here or press to choose several', 'Перетащите картинки или нажмите, чтобы выбрать несколько')}
        <span className="mt-1 block text-[12px] text-adm-dim">{say('JPG, PNG, WEBP or AVIF up to 10 MB each', 'JPG, PNG, WEBP или AVIF до 10 МБ каждая')}</span>
      </DropZone>
      <input
        type="text"
        aria-label={say('Link to a picture', 'Ссылка на картинку')}
        placeholder={say('Or paste a link to a picture and press Enter', 'Или вставьте ссылку на картинку и нажмите Enter')}
        className={cx(FIELD, 'mt-2')}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          const field = e.currentTarget
          const url = field.value.trim()
          if (url) { onChange([...values, url]); field.value = '' }
        }}
      />
    </Labelled>
  )
}
