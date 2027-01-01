'use client'

import { useSay, useSpeak } from '@/components/admin/lang'
import { AREA, Button, FIELD, Handle, Icon, IconButton, LIFTED, PAGE, PageTitle } from '@/components/admin/ui'
import { useEffect, useRef, useState, useCallback } from 'react'
import { Reorder, useDragControls } from 'framer-motion'
import toast from 'react-hot-toast'
import type { TeamMember } from '@/lib/team'
import { compressImage } from '@/lib/compressImage'

const EMPTY_MEMBER = (): TeamMember => ({
  id:     crypto.randomUUID(),
  name:   '',
  role:   '',
  roleRu: '',
  roleUz: '',
  bio:    '',
  bioRu:  '',
  bioUz:  '',
  photo:  '',
  order:  Date.now(),
})

export default function AdminTeamPage() {
  const say = useSay()
  const speak = useSpeak()
  const [members,  setMembers]  = useState<TeamMember[]>([])
  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [savingOrder, setSavingOrder] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    fetch('/api/team', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: TeamMember[]) => setMembers(data))
      .catch(() => toast.error(speak('Could not load the team', 'Не удалось загрузить команду')))
      .finally(() => setLoading(false))
  }, [speak])

  const set = (id: string, key: keyof TeamMember, value: string) => {
    setMembers((prev) => prev.map((m) => m.id === id ? { ...m, [key]: value } : m))
    setDirty(true)
  }

  const addMember = () => {
    setMembers((prev) => [...prev, EMPTY_MEMBER()])
    setDirty(true)
  }

  const removeMember = (id: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== id))
    setDirty(true)
  }

  const persistOrder = useCallback(async (ordered: TeamMember[]) => {
    setSavingOrder(true)
    try {
      const res = await fetch('/api/team/reorder', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ordered.map((m) => m.id) }),
      })
      if (!res.ok) throw new Error()
    } catch {
      toast.error(speak('Reorder failed', 'Не удалось изменить порядок'))
    } finally {
      setSavingOrder(false)
    }
  }, [speak])

  const handleReorder = (next: TeamMember[]) => {
    setMembers(next.map((m, i) => ({ ...m, order: i + 1 })))
    // Only live-persist order for members that exist on the server (no unsaved new rows).
    const canPersist = !dirty && next.every((m) => m.name || m.role || m.bio || m.photo)
    if (!canPersist) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => persistOrder(next), 400)
  }

  const uploadPhoto = async (id: string, original: File) => {
    setUploading(id)
    try {
      const file = await compressImage(original)
      const fd = new FormData()
      fd.append('file', file)
      fd.append('folder', 'team')
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      if (!res.ok) throw new Error()
      const { url } = await res.json()
      set(id, 'photo', url)
      toast.success(say('Photo uploaded', 'Фото загружено'))
    } catch {
      toast.error(say('Upload failed', 'Не удалось загрузить'))
    } finally {
      setUploading(null)
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const numbered = members.map((m, i) => ({ ...m, order: i + 1 }))
      const res = await fetch('/api/team', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(numbered),
      })
      if (!res.ok) throw new Error()
      setMembers(numbered)
      setDirty(false)
      toast.success(say('The team is saved', 'Команда сохранена'))
    } catch {
      toast.error(say('Save failed', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Team', 'Команда')}
        hint={<>
          {say('People on the site, in this order', 'Люди на сайте, в этом же порядке')}
          {savingOrder ? <span className="text-adm-yellow-ink"> {say('· saving order…', '· сохраняю порядок…')}</span> : dirty && <span className="text-adm-yellow-ink"> {say('· unsaved changes', '· есть несохранённое')}</span>}
        </>}
        action={<>
          <Button look="pill" onClick={addMember}><Icon name="plus" size={14} />{say('Add a person', 'Добавить человека')}</Button>
          <Button onClick={save} disabled={saving || loading}>{saving ? say('Saving…', 'Сохраняю…') : say('Save', 'Сохранить')}</Button>
        </>}
      />

      {loading ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-adm-lg bg-adm-panel" />
          ))}
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={members}
          onReorder={handleReorder}
          as="div"
          className="space-y-2"
        >
          {members.map((member, i) => (
            <MemberCard
              key={member.id}
              member={member}
              index={i}
              uploading={uploading === member.id}
              onChange={(key, val) => set(member.id, key, val)}
              onPhotoUpload={(file) => uploadPhoto(member.id, file)}
              onRemove={() => removeMember(member.id)}
            />
          ))}

          {members.length === 0 && (
            <div className="text-center py-16 text-adm-dim text-sm">
              {say('Nobody here yet.', 'Пока никого нет.')}{' '}
              <button onClick={addMember} className="text-adm-ink underline underline-offset-4">{say('Add one', 'Добавить')}</button>
            </div>
          )}
        </Reorder.Group>
      )}
    </div>
  )
}

/* ── Member card ─────────────────────────────────────────────────────────── */

interface CardProps {
  member:       TeamMember
  index:        number
  uploading:    boolean
  onChange:     (key: keyof TeamMember, val: string) => void
  onPhotoUpload:(file: File) => void
  onRemove:     () => void
}

function MemberCard({
  member, index, uploading,
  onChange, onPhotoUpload, onRemove,
}: CardProps) {
  const say = useSay()
  const fileRef  = useRef<HTMLInputElement>(null)
  const controls = useDragControls()

  const initials = member.name
    ? member.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?'

  return (
    <Reorder.Item
      value={member}
      dragListener={false}
      dragControls={controls}
      as="div"
      whileDrag={LIFTED}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
    >
      <div className="overflow-hidden rounded-adm-lg bg-adm-panel">
        {/* Card header */}
        <div className="flex items-center gap-1 px-3 pt-3">
          <Handle onPointerDown={(e) => controls.start(e)} aria-label={say(`Drag ${member.name || 'no name'} to reorder`, `Перетащить: ${member.name || 'без имени'}`)} />
          <h2 className="min-w-0 flex-1 truncate pl-1 text-[18px] font-light text-adm-ink">{member.name || say(`Person ${index + 1}`, `Человек ${index + 1}`)}</h2>
          <IconButton icon="trash" label={say(`Remove ${member.name || 'no name'}`, `Убрать: ${member.name || 'без имени'}`)} hint={say('Remove member', 'Убрать')} onClick={onRemove} />
        </div>

        <div className="flex flex-col gap-5 p-4 sm:flex-row sm:p-5">
          {/* Photo */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              className="w-28 h-28 rounded-adm overflow-hidden bg-adm-card flex items-center justify-center cursor-pointer group relative"
              onClick={() => fileRef.current?.click()}
              aria-label={say('Change photo', 'Заменить фото')}
            >
              {member.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.photo}
                  alt={member.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-light text-adm-dim" aria-hidden="true">{initials}</span>
              )}
              <div className="absolute inset-0 bg-adm-shade/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="text-[12px] text-adm-page">{say('Change', 'Заменить')}</span>
              </div>
              {uploading && (
                <div className="absolute inset-0 bg-adm-shade/70 flex items-center justify-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-adm-pill border-t-transparent" />
                </div>
              )}
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="text-xs text-adm-dim hover:text-adm-ink transition-colors disabled:opacity-50"
            >
              {uploading ? say('Uploading…', 'Загружаю…') : say('Upload photo', 'Загрузить фото')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onPhotoUpload(file)
                e.target.value = ''
              }}
            />
          </div>

          {/* Fields */}
          <div className="min-w-0 flex-1 grid grid-cols-1 gap-4">
            {/* Name (shared) */}
            <div>
              <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Name', 'Имя')}</label>
              <input
                type="text"
                placeholder={say('Full name', 'Имя и фамилия')}
                value={member.name}
                onChange={(e) => onChange('name', e.target.value)}
                className={FIELD}
              />
            </div>

            {/* Role EN / RU / UZ */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Role (EN)', 'Должность (EN)')}</label>
                <input
                  type="text"
                  placeholder="Creative Director"
                  value={member.role}
                  onChange={(e) => onChange('role', e.target.value)}
                  className={FIELD}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Role (RU)', 'Должность (RU)')}</label>
                <input
                  type="text"
                  placeholder="Арт-директор"
                  value={member.roleRu}
                  onChange={(e) => onChange('roleRu', e.target.value)}
                  className={FIELD}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Role (UZ)', 'Должность (UZ)')}</label>
                <input
                  type="text"
                  placeholder="Kreativ direktor"
                  value={member.roleUz ?? ''}
                  onChange={(e) => onChange('roleUz', e.target.value)}
                  className={FIELD}
                />
              </div>
            </div>

            {/* Bio EN / RU / UZ */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Bio (EN)', 'О человеке (EN)')}</label>
                <textarea
                  rows={3}
                  placeholder="Short bio in English…"
                  value={member.bio}
                  onChange={(e) => onChange('bio', e.target.value)}
                  className={AREA}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Bio (RU)', 'О человеке (RU)')}</label>
                <textarea
                  rows={3}
                  placeholder="Краткое описание на русском…"
                  value={member.bioRu}
                  onChange={(e) => onChange('bioRu', e.target.value)}
                  className={AREA}
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-adm-soft block mb-1.5">{say('Bio (UZ)', 'О человеке (UZ)')}</label>
                <textarea
                  rows={3}
                  placeholder="Oʻzbek tilida qisqacha tavsif…"
                  value={member.bioUz ?? ''}
                  onChange={(e) => onChange('bioUz', e.target.value)}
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
