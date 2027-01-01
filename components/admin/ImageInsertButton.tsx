'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { DropZone, Icon } from '@/components/admin/ui'
import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import { compressImage } from '@/lib/compressImage'

interface Props {
  /** Called with the uploaded image URL so the parent can insert it. */
  onInsert: (url: string) => void
}

/**
 * Compact uploader used inside the Markdown body editor. Reuses the
 * same compress → /api/upload pipeline as the cover <FileUpload>, but
 * instead of storing a value it hands the resulting URL back so the
 * caller can splice a `![](url)` tag into the article at the cursor.
 */
export function ImageInsertButton({ onInsert }: Props) {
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
        const data = (await res.json()) as { url?: string; error?: string }

        if (res.ok && data.url) {
          onInsert(data.url)
          const savedKb = Math.max(0, Math.round((original.size - file.size) / 1024))
          toast.success(savedKb > 50 ? speak(`The picture is inserted, ${savedKb} KB lighter`, `Картинка вставлена, стала легче на ${savedKb} КБ`) : speak('The picture is inserted', 'Картинка вставлена'))
        } else {
          toast.error(data.error ?? speak('Upload failed', 'Не удалось загрузить'))
        }
      } catch {
        toast.error(speak('Upload failed', 'Не удалось загрузить'))
      } finally {
        setUploading(false)
      }
    },
    [onInsert, speak])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.avif'] },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: false,
  })

  return (
    <DropZone {...getRootProps()} active={isDragActive} className="mb-2 flex !min-h-[44px] items-center justify-center gap-2 !p-2">
      <input {...getInputProps()} aria-label={say('A picture for the text', 'Картинка в текст')} />
      <Icon name="image" size={15} />
      {uploading ? say('Uploading…', 'Загружаю…') : isDragActive ? say('Let go to insert', 'Отпустите, чтобы вставить') : say('Insert a picture at the cursor', 'Вставить картинку в место курсора')}
    </DropZone>
  )
}
