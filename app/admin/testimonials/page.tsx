'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { AREA, Button, FIELD, Handle, Icon, IconButton, LIFTED, PAGE, PRESS, PageTitle } from '@/components/admin/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Reorder, useDragControls } from 'framer-motion'
import toast from 'react-hot-toast'
import type { Testimonial } from '@/lib/testimonials'
import { compressImage } from '@/lib/compressImage'

const EMPTY = (): Testimonial => ({
  id:       crypto.randomUUID(),
  author:   '',
  role:     '',
  roleRu:   '',
  roleUz:   '',
  quote:    '',
  quoteRu:  '',
  quoteUz:  '',
  avatar:   '',
  rating:   5,
  featured: false,
  order:    Date.now(),
})

export default function AdminTestimonialsPage() {
  const say = useSay()
  const speak = useSpeak()
  const [items, setItems] = useState<Testimonial[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingOrder, setSavingOrder] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: Testimonial[]) => setItems(data))
      .catch(() => toast.error(speak('Could not load the testimonials', 'Не удалось загрузить отзывы')))
      .finally(() => setLoading(false))
  }, [speak])

  const set = (id: string, key: keyof Testimonial, value: Testimonial[keyof Testimonial]) => {
    setItems((prev) => prev.map((t) => t.id === id ? { ...t, [key]: value } : t))
    setDirty(true)
  }

  const add = () => {
    setItems((prev) => [...prev, EMPTY()])
    setDirty(true)
  }

  const remove = (id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id))
    setDirty(true)
  }

  const persistOrder = useCallback(async (ordered: Testimonial[]) => {
    setSavingOrder(true)
    try {
      const res = await fetch('/api/testimonials/reorder', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ordered.map((t) => t.id) }),
      })
      if (!res.ok) throw new Error()
    } catch {
      toast.error(speak('Reorder failed', 'Не удалось изменить порядок'))
    } finally {
      setSavingOrder(false)
    }
  }, [speak])

  const handleReorder = (next: Testimonial[]) => {
    setItems(next.map((t, i) => ({ ...t, order: i + 1 })))
    if (dirty) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => persistOrder(next), 400)
  }

  const uploadAvatar = async (id: string, original: File) => {
    setUploading(id)
    try {
      const file = await compressImage(original)
      const fd = new FormData()
      fd.append('file', file)
      fd.append('folder', 'testimonials')
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      if (!res.ok) throw new Error()
      const { url } = await res.json()
      set(id, 'avatar', url)
      toast.success(say('The photo is uploaded', 'Фото загружено'))
    } catch {
      toast.error(say('Upload failed', 'Не удалось загрузить'))
    } finally {
      setUploading(null)
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const numbered = items.map((t, i) => ({ ...t, order: i + 1 }))
      const res = await fetch('/api/testimonials', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(numbered),
      })
      if (!res.ok) throw new Error()
      setItems(numbered)
      setDirty(false)
      toast.success(say('The testimonials are saved', 'Отзывы сохранены'))
    } catch {
      toast.error(say('Save failed', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Testimonials', 'Отзывы')}
        hint={<>
          {say('Client quotes shown on Home and About, in this order', 'Слова клиентов на главной и на странице «О нас», в этом же порядке')}
          {savingOrder ? <span className="text-adm-yellow-ink"> {say('· saving order…', '· сохраняю порядок…')}</span> : dirty && <span className="text-adm-yellow-ink"> {say('· unsaved changes', '· есть несохранённое')}</span>}
        </>}
        action={<>
          <Button look="pill" onClick={add}><Icon name="plus" size={14} />{say('Add testimonial', 'Добавить отзыв')}</Button>
          <Button onClick={save} disabled={saving || loading}>{saving ? say('Saving…', 'Сохраняю…') : say('Save', 'Сохранить')}</Button>
        </>}
      />

      {loading ? (
        <div className="space-y-2">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-adm-lg bg-adm-panel" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 text-adm-dim text-sm">
          {say('No testimonials yet.', 'Отзывов пока нет.')}{' '}
          <button onClick={add} className="text-adm-ink underline underline-offset-4">{say('Add one', 'Добавить')}</button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={items}
          onReorder={handleReorder}
          as="div"
          className="space-y-2"
        >
          {items.map((t, i) => (
            <Card
              key={t.id}
              item={t}
              index={i}
              uploading={uploading === t.id}
              onChange={(k, v) => set(t.id, k, v)}
              onAvatarUpload={(f) => uploadAvatar(t.id, f)}
              onRemove={() => remove(t.id)}
            />
          ))}
        </Reorder.Group>
      )}
    </div>
  )
}

interface CardProps {
  item: Testimonial
  index: number
  uploading: boolean
  onChange: (key: keyof Testimonial, val: Testimonial[keyof Testimonial]) => void
  onAvatarUpload: (file: File) => void
  onRemove: () => void
}

function Card({ item, index, uploading, onChange, onAvatarUpload, onRemove }: CardProps) {
  const say = useSay()
  const fileRef = useRef<HTMLInputElement>(null)
  const controls = useDragControls()
  const initials = item.author
    ? item.author.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?'

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      as="div"
      whileDrag={LIFTED}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
    >
      <div className="overflow-hidden rounded-adm-lg bg-adm-panel">
        <div className="flex items-center gap-1 px-3 pt-3">
          <Handle onPointerDown={(e) => controls.start(e)} aria-label={say('Drag to reorder', 'Перетащите, чтобы изменить порядок')} />
          <h2 className="min-w-0 flex-1 truncate pl-1 text-[18px] font-light text-adm-ink">{item.author || say(`Testimonial ${index + 1}`, `Отзыв ${index + 1}`)}</h2>
          <label className="flex min-h-[40px] cursor-pointer select-none items-center gap-2 px-2 text-[13px] text-adm-soft">
            <input type="checkbox" checked={!!item.featured} onChange={(e) => onChange('featured', e.target.checked)} className="h-4 w-4 accent-adm-ink" />
            {say('Featured', 'Выделить')}
          </label>
          <IconButton icon="trash" label={say(`Remove testimonial from ${item.author}`, `Убрать отзыв: ${item.author}`)} hint={say('Remove', 'Убрать')} onClick={onRemove} />
        </div>

        <div className="flex flex-col gap-5 p-4 sm:flex-row sm:p-5">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={say('Change the photo', 'Заменить фото')}
              className="w-20 h-20 rounded-full overflow-hidden bg-adm-card flex items-center justify-center cursor-pointer relative"
            >
              {item.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.avatar} alt={item.author} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xl font-light text-adm-dim" aria-hidden="true">{initials}</span>
              )}
              {uploading && (
                <div className="absolute inset-0 bg-adm-shade/70 flex items-center justify-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-adm-pill border-t-transparent" />
                </div>
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onAvatarUpload(f)
                e.target.value = ''
              }}
            />
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChange('rating', n)}
                  aria-label={say(`Rating: ${n}`, `Оценка: ${n}`)}
                  className={`p-1 ${PRESS} ${n <= (item.rating ?? 5) ? 'text-adm-ink' : 'text-adm-step2'}`}
                >
                  <Icon name="star" size={15} />
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 flex-1 grid grid-cols-1 gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Author', 'Автор')}</label>
                <input
                  type="text"
                  placeholder="Farrukh Karimov"
                  value={item.author}
                  onChange={(e) => onChange('author', e.target.value)}
                  className={FIELD}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Role (EN)', 'Должность (EN)')}</label>
                <input
                  type="text"
                  placeholder="CEO, Uzum Market"
                  value={item.role}
                  onChange={(e) => onChange('role', e.target.value)}
                  className={FIELD}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Role (RU)', 'Должность (RU)')}</label>
                <input
                  type="text"
                  placeholder="CEO, Uzum Market"
                  value={item.roleRu}
                  onChange={(e) => onChange('roleRu', e.target.value)}
                  className={FIELD}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Role (UZ)', 'Должность (UZ)')}</label>
                <input
                  type="text"
                  placeholder="CEO, Uzum Market"
                  value={item.roleUz ?? ''}
                  onChange={(e) => onChange('roleUz', e.target.value)}
                  className={FIELD}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Quote (EN)', 'Отзыв (EN)')}</label>
                <textarea
                  rows={3}
                  placeholder="They nailed the brand on the first round…"
                  value={item.quote}
                  onChange={(e) => onChange('quote', e.target.value)}
                  className={AREA}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Quote (RU)', 'Отзыв (RU)')}</label>
                <textarea
                  rows={3}
                  placeholder="С первого подхода попали в бренд…"
                  value={item.quoteRu}
                  onChange={(e) => onChange('quoteRu', e.target.value)}
                  className={AREA}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Quote (UZ)', 'Отзыв (UZ)')}</label>
                <textarea
                  rows={3}
                  placeholder="Brendni birinchi urinishdayoq topishdi…"
                  value={item.quoteUz ?? ''}
                  onChange={(e) => onChange('quoteUz', e.target.value)}
                  className={AREA}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Reorder.Item>
  )
}
