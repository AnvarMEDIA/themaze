'use client'

import { useState, type ReactNode } from 'react'
import { AREA, Button, FIELD, Labelled, SelectField } from '../ui'
import { useFinanceLang } from './lang'

/** The admin's own fields (components/admin/ui), handing over a value instead of an event. */
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <Labelled label={label} hint={hint}>{children}</Labelled>
}

export function Text({
  value, onChange, placeholder, required, type = 'text', maxLength, list,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  required?: boolean
  type?: string
  maxLength?: number
  /** The id of a <datalist> with what can be picked. */
  list?: string
}) {
  return (
    <input
      type={type}
      value={value}
      required={required}
      maxLength={maxLength}
      placeholder={placeholder}
      list={list}
      onChange={(e) => onChange(e.target.value)}
      className={FIELD}
    />
  )
}

export function Area({
  value, onChange, placeholder, rows = 3,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <textarea
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${AREA} !resize-none`}
    />
  )
}

export function Select({
  value, onChange, options,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <SelectField value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </SelectField>
  )
}

export function NumberField({
  value, onChange, placeholder, step = 'any',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  step?: string
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min="0"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${FIELD} tabular-nums`}
    />
  )
}

export function FormActions({
  busy, onCancel, submitLabel, onDelete,
}: {
  busy?: boolean
  onCancel: () => void
  submitLabel?: string
  /** When provided, a Delete button appears on the left (used for editing). */
  onDelete?: () => void | Promise<void>
}) {
  const { t } = useFinanceLang()
  const [deleting, setDeleting] = useState(false)
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2">
      {onDelete && (
        <Button
          look="danger"
          onClick={async () => {
            setDeleting(true)
            try { await onDelete() } finally { setDeleting(false) }
          }}
          disabled={busy || deleting}
          className="mr-auto !px-3"
        >
          {t('common.delete')}
        </Button>
      )}
      <Button look="calm" onClick={onCancel}>{t('common.cancel')}</Button>
      <Button type="submit" disabled={busy}>{busy ? t('common.saving') : (submitLabel ?? t('common.save'))}</Button>
    </div>
  )
}
