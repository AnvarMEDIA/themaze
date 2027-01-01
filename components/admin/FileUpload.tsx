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
  value: string
  onChange: (url: string) => void
}

export function FileUpload({ label, value, onChange }: Props) {
  const say = useSay()
  const speak = useSpeak()
  const [uploading, setUploading] = useState(false)

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const original = acceptedFiles[0]
      if (!original) return

      setUploading(true)
      try {
        const file = await compressImage(original)
        const formData = new FormData()
        formData.append('file', file)

        const res  = await fetch('/api/upload', { method: 'POST', body: formData })
        const data = await res.json() as { url?: string; error?: string }

        if (res.ok && data.url) {
          onChange(data.url)
          const savedKb = Math.max(0, Math.round((original.size - file.size) / 1024))
          toast.success(savedKb > 50 ? speak(`The picture is uploaded, ${savedKb} KB lighter`, `Картинка загружена, стала легче на ${savedKb} КБ`) : speak('The picture is uploaded', 'Картинка загружена'))
        } else {
          toast.error(data.error ?? speak('Upload failed', 'Не удалось загрузить'))
        }
      } catch {
        toast.error(speak('Upload failed', 'Не удалось загрузить'))
      }
      setUploading(false)
    },
    [onChange, speak])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.avif'] },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: false,
  })

  return (
    <Labelled label={label} group>
      <div className="space-y-[3px]">
        {value && (
          <div className="relative aspect-video overflow-hidden rounded-adm bg-adm-card">
            <Image src={value} alt="" fill className="object-cover" />
            <IconButton icon="trash" label={say('Remove the picture', 'Удалить картинку')} onClick={() => onChange('')} className="absolute right-2 top-2 !bg-adm-pill !text-adm-ink" />
          </div>
        )}
        <DropZone {...getRootProps()} active={isDragActive}>
          <input {...getInputProps()} aria-label={label} />
          {uploading
            ? say('Uploading…', 'Загружаю…')
            : isDragActive
              ? say('Let go to upload', 'Отпустите, чтобы загрузить')
              : value ? say('Replace the picture', 'Заменить картинку') : say('Drop a picture here or press to choose', 'Перетащите картинку или нажмите, чтобы выбрать')}
          <span className="mt-1 block text-[12px] text-adm-dim">{say('JPG, PNG, WEBP or AVIF up to 10 MB', 'JPG, PNG, WEBP или AVIF до 10 МБ')}</span>
        </DropZone>
        <input type="text" aria-label={say('Link to the picture', 'Ссылка на картинку')} placeholder={say('Or paste a link to a picture', 'Или вставьте ссылку на картинку')} value={value} onChange={(e) => onChange(e.target.value)} className={cx(FIELD, 'mt-2')} />
      </div>
    </Labelled>
  )
}
