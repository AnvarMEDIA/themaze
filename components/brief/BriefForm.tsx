'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { Arrow } from '@/components/ui/Arrow'
import toast from 'react-hot-toast'
import PhoneInput, { isValidPhoneNumber } from 'react-phone-number-input'
import flags from 'react-phone-number-input/flags'
import { FormNeedsScript } from '@/components/ui/FormNeedsScript'
import { reportLead } from '@/lib/leadEvent'
import { BriefSheet } from './BriefSheet'
import { STYLE_ART } from './styleArt'

/* ── Types ──────────────────────────────────────────────────────────────── */

interface FormData {
  name: string; email: string; phone: string; company: string; website: string
  services: string[]; description: string; goals: string; audience: string; competitors: string
  styles: string[]; colors: string[]; refLinks: string
  timeline: string; budget: string; source: string; notes: string
  hp: string
}

interface StyleCard   { id: string; label: string; desc: string }
interface ColorCard   { id: string; label: string; desc: string; swatches: string[] }
interface ServiceItem { id: string; label: string }

/* ── Shared class strings ─────────────────────────────────────────────── */

type FieldKey = 'name' | 'phone' | 'email' | 'description'

/** A style or a palette to pick: the picked one is drawn round twice as thick, and ticked. */
const cardClass = (active: boolean) => cn(
  'group relative flex flex-col rounded-xl border p-3.5 sm:p-4 text-left',
  'transition-[transform,border-color,box-shadow] duration-150 ease-out active:scale-[0.98]',
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-lime focus-visible:ring-offset-2 focus-visible:ring-offset-maze-black',
  active ? 'border-maze-lime shadow-[inset_0_0_0_1px_rgb(var(--lime))]' : 'border-maze-border hover:border-maze-cream/50',
)

// On a wide screen the form has the brief sheet beside it; the column for
// the sheet is narrow enough to leave the form its usual measure.
const COLUMNS =
  'lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-16'

const Check = () => (
  <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-maze-lime text-maze-ink flex items-center justify-center">
    <svg width="10" height="8" viewBox="0 0 8 6" fill="none">
      <path d="M1 3L3 5L7 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  </span>
)

/* ── Component ──────────────────────────────────────────────────────────── */

export function BriefForm() {
  const t            = useTranslations('brief')
  const steps        = t.raw('steps')        as string[]
  const timelines    = t.raw('timelines')    as string[]
  const budgets      = t.raw('budgets')      as string[]
  const styleCards   = t.raw('styleCards')   as StyleCard[]
  const colorCards   = t.raw('colorCards')   as ColorCard[]
  const serviceItems = t.raw('services')     as ServiceItem[]

  const [step,      setStep]      = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const [loading,   setLoading]   = useState(false)
  const mountedAt = useRef(Date.now())

  const [form, setForm] = useState<FormData>({
    name: '', email: '', phone: '', company: '', website: '',
    services: [], description: '', goals: '', audience: '', competitors: '',
    styles: [], colors: [], refLinks: '',
    timeline: '', budget: '', source: '', notes: '',
    hp: '',
  })

  const set = (key: keyof FormData, value: string) =>
    setForm((p) => ({ ...p, [key]: value }))

  const toggle = (key: 'services' | 'styles' | 'colors', value: string) =>
    setForm((p) => {
      const arr = p[key] as string[]
      return { ...p, [key]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value] }
    })

  // A new step, and the thank-you, start at the form's own top. It used to be
  // the page's: on a phone that was the page heading again, every step.
  const top = useRef<HTMLDivElement>(null)
  const arrived = useRef(false)
  useEffect(() => {
    if (!arrived.current) { arrived.current = true; return }
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [step, submitted])

  // The brief as a document (BriefSheet): beside the form on a wide screen,
  // in the last step on a narrow one, and stamped once it is sent.
  const sheetProps = { data: form, services: serviceItems, styles: styleCards, palettes: colorCards }

  // What is missing is said under the field it is missing from, after the
  // first try to go on; a mistyped number or address, once it is left.
  const errors: Partial<Record<FieldKey, string>> = {}
  if (!form.name.trim()) errors.name = t('validation.nameRequired')
  if (!form.phone) errors.phone = t('validation.phoneRequired')
  else if (!isValidPhoneNumber(form.phone)) errors.phone = t('validation.phoneInvalid')
  if (form.email.trim() && !/\S+@\S+\.\S+/.test(form.email)) errors.email = t('validation.emailInvalid')
  if (!form.description.trim()) errors.description = t('validation.descRequired')

  const [tried, setTried] = useState(false)
  const [left, setLeft]   = useState<Partial<Record<FieldKey, boolean>>>({})
  const shown = (key: FieldKey) => (tried || (left[key] && form[key]) ? errors[key] : undefined)
  const leave = (key: FieldKey) => () => setLeft((p) => ({ ...p, [key]: true }))
  const mark  = (key: FieldKey) => (shown(key) ? { 'aria-invalid': true, 'aria-describedby': `bf-${key}-error` } as const : {})
  const error = (key: FieldKey) => shown(key) && <p id={`bf-${key}-error`} className="field-error">{shown(key)}</p>

  const handleNext = () => {
    const first = (step === 1 ? ['name', 'phone', 'email'] as const : step === 2 ? ['description'] as const : []).find((key) => errors[key])
    setTried(!!first)
    if (first) {
      const el = document.getElementById(`bf-${first}`)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    setStep((s) => s + 1)
  }

  const handleBack = () => setStep((s) => s - 1)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const elapsed = Date.now() - mountedAt.current
      if (elapsed < 2000) {
        setSubmitted(true)
        return
      }
      const res = await fetch('/api/brief', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      })
      if (res.status === 429) { toast.error(t('tooMany')); return }
      if (!res.ok) throw new Error()
      // As in the contact form: a filled honeypot is accepted and dropped.
      if (!form.hp.trim()) reportLead('brief')
      setSubmitted(true)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  /* ── Success screen ───────────────────────────────────────────────────── */

  if (submitted) {
    return (
      <div ref={top} className={cn(COLUMNS, 'scroll-mt-24')}>
        {/* Top-aligned beside the sheet on a wide screen: centred in a row
            as tall as the sheet, the thank-you would start below the fold. */}
        <div className="flex flex-col items-center justify-center py-16 text-center lg:items-start lg:justify-start lg:py-0 lg:pt-10 lg:text-left">
          <p className="label-sm text-maze-muted mb-5">{t('success.label')}</p>
          <h2 className="heading-lg text-maze-cream mb-4">{t('success.heading')}</h2>
          <p className="body-lg text-maze-muted max-w-sm mb-10">{t('success.body')}</p>
          <Link href="/" className="btn btn-primary">{t('success.cta')}</Link>
        </div>
        <div data-brief-sheet className="mx-auto w-full max-w-sm pb-8 lg:max-w-none lg:pb-0 lg:pt-8">
          <BriefSheet {...sheetProps} stamped />
        </div>
      </div>
    )
  }

  /* ── Render ───────────────────────────────────────────────────────────── */

  const headings = [t('step1.heading'), t('step2.heading'), t('step3.heading'), t('step4.heading')]
  const subs     = [t('step1.sub'),     t('step2.sub'),     t('step3.sub'),     t('step4.sub')]

  const navButtons = (isSubmit = false) => (
    <div className="flex gap-3 mt-10 pt-8 border-t border-maze-border">
      {step > 1 && (
        <button type="button" onClick={handleBack} className="btn btn-outline min-h-[54px]">
          <Arrow direction="left" className="btn-arrow" />
          {t('nav.back')}
        </button>
      )}
      <button
        type={isSubmit ? 'submit' : 'button'}
        onClick={isSubmit ? undefined : handleNext}
        disabled={loading}
        className="btn btn-primary flex-1 min-h-[54px]"
      >
        {isSubmit ? (loading ? t('nav.submitting') : t('nav.submit')) : t('nav.next')}
        {!loading && <Arrow direction={isSubmit ? 'up-right' : 'right'} className="btn-arrow" />}
      </button>
    </div>
  )

  return (
    <div ref={top} className={cn(COLUMNS, 'scroll-mt-24')}>
      <div className="min-w-0">
        {/* The steps are a script's doing: without one, say so up front. */}
        <FormNeedsScript className="mb-10" />

        {/* Progress. On a phone there is no room for four names: the one the
            visitor is on is written out under the line. */}
        <div className="mb-10">
          <ol className="flex items-center">
            {steps.map((label, i) => {
              const n       = i + 1
              const done    = n < step
              const current = n === step
              return (
                <li key={n} aria-current={current ? 'step' : undefined} className="flex items-center flex-1 last:flex-none">
                  <span className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold tabular-nums transition-[color,background-color,border-color] duration-200',
                        done ? 'bg-maze-lime text-maze-ink' : current ? 'border-2 border-maze-lime text-maze-cream' : 'border border-maze-border text-maze-muted',
                      )}
                    >
                      {done ? (
                        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="w-4 h-4">
                          <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : n}
                    </span>
                    <span className={cn('sr-only sm:not-sr-only text-sm', current ? 'font-semibold text-maze-cream' : 'text-maze-muted')}>{label}</span>
                  </span>
                  {n < steps.length && (
                    <span aria-hidden="true" className={cn('h-px flex-1 mx-3 transition-colors duration-200', done ? 'bg-maze-lime' : 'bg-maze-border')} />
                  )}
                </li>
              )
            })}
          </ol>
          <p aria-hidden="true" className="sm:hidden mt-3 text-sm text-maze-muted">
            {t('stepOf', { n: step, total: steps.length })} · <span className="font-semibold text-maze-cream">{steps[step - 1]}</span>
          </p>
        </div>

        {/* Step heading */}
        <div className="mb-8">
          <h2 className="heading-lg text-maze-cream mb-2">{headings[step - 1]}</h2>
          <p className="body-lg text-maze-muted">{subs[step - 1]}</p>
        </div>

        {/* ── Step 1 ── */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bf-name" className="field-label">{t('fields.name')} *</label>
                <input
                  id="bf-name" type="text" required autoComplete="name"
                  placeholder={t('fields.namePlaceholder')}
                  value={form.name} onChange={(e) => set('name', e.target.value)}
                  className="field"
                  {...mark('name')}
                />
                {error('name')}
              </div>
              <div>
                <label htmlFor="bf-phone" className="field-label">{t('fields.phone')} *</label>
                <PhoneInput
                  id="bf-phone" international defaultCountry="UZ" flags={flags}
                  value={form.phone} onChange={(v) => set('phone', v ?? '')}
                  placeholder="+998 90 123 45 67"
                  onBlur={leave('phone')}
                  className={cn('maze-phone', shown('phone') && 'maze-phone--invalid')}
                  numberInputProps={{ autoComplete: 'tel', required: true }}
                  {...mark('phone')}
                />
                {error('phone')}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bf-email" className="field-label">{t('fields.email')}</label>
                <input
                  id="bf-email" type="email" autoComplete="email"
                  placeholder={t('fields.emailPlaceholder')}
                  value={form.email} onChange={(e) => set('email', e.target.value)}
                  className="field"
                  onBlur={leave('email')}
                  {...mark('email')}
                />
                {error('email')}
              </div>
              <div>
                <label htmlFor="bf-company" className="field-label">{t('fields.company')}</label>
                <input
                  id="bf-company" type="text" autoComplete="organization"
                  placeholder={t('fields.companyPlaceholder')}
                  value={form.company} onChange={(e) => set('company', e.target.value)}
                  className="field"
                />
              </div>
            </div>

            <div>
              <label htmlFor="bf-website" className="field-label">{t('fields.website')}</label>
              <input
                id="bf-website" type="url" autoComplete="url"
                placeholder={t('fields.websitePlaceholder')}
                value={form.website} onChange={(e) => set('website', e.target.value)}
                className="field"
              />
            </div>

            {navButtons()}
          </div>
        )}

        {/* ── Step 2 ── */}
        {step === 2 && (
          <div className="space-y-7">
            <div>
              <p id="bf-services-label" className="field-label mb-1">{t('fields.services')}</p>
              <p className="text-sm text-maze-muted mb-3">{t('fields.servicesHint')}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-labelledby="bf-services-label">
                {serviceItems.map((s) => (
                  <button
                    key={s.id} type="button"
                    aria-pressed={form.services.includes(s.id)}
                    onClick={() => toggle('services', s.id)}
                    className="chip"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="bf-description" className="field-label">{t('fields.description')} *</label>
              <textarea
                id="bf-description" required rows={5}
                placeholder={t('fields.descriptionPlaceholder')}
                value={form.description} onChange={(e) => set('description', e.target.value)}
                className="field"
                {...mark('description')}
              />
              {error('description')}
            </div>

            <div>
              <label htmlFor="bf-goals" className="field-label">{t('fields.goals')}</label>
              <textarea
                id="bf-goals" rows={3}
                placeholder={t('fields.goalsPlaceholder')}
                value={form.goals} onChange={(e) => set('goals', e.target.value)}
                className="field"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bf-audience" className="field-label">{t('fields.audience')}</label>
                <textarea
                  id="bf-audience" rows={3}
                  placeholder={t('fields.audiencePlaceholder')}
                  value={form.audience} onChange={(e) => set('audience', e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="bf-competitors" className="field-label">{t('fields.competitors')}</label>
                <textarea
                  id="bf-competitors" rows={3}
                  placeholder={t('fields.competitorsPlaceholder')}
                  value={form.competitors} onChange={(e) => set('competitors', e.target.value)}
                  className="field"
                />
              </div>
            </div>

            {navButtons()}
          </div>
        )}

        {/* ── Step 3 ── */}
        {step === 3 && (
          <div className="space-y-10">
            <div>
              <p id="bf-styles-label" className="field-label mb-1">{t('fields.styles')}</p>
              <p className="text-sm text-maze-muted mb-4">{t('fields.stylesHint')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" role="group" aria-labelledby="bf-styles-label">
                {styleCards.map((card) => {
                  const active = form.styles.includes(card.id)
                  return (
                    <button
                      key={card.id} type="button"
                      aria-pressed={active}
                      onClick={() => toggle('styles', card.id)}
                      className={cardClass(active)}
                    >
                      <div className={`w-full aspect-square mb-3 transition-colors duration-150 ${active ? 'text-maze-lime' : 'text-maze-muted group-hover:text-maze-cream'}`}>
                        {STYLE_ART[card.id]}
                      </div>
                      <p className="text-sm font-semibold leading-snug text-maze-cream mb-0.5 break-words hyphens-auto">
                        {card.label}
                      </p>
                      <p className="text-xs text-maze-muted leading-snug">{card.desc}</p>
                      {active && <Check />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <p id="bf-colors-label" className="field-label mb-1">{t('fields.colors')}</p>
              <p className="text-sm text-maze-muted mb-4">{t('fields.colorsHint')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="group" aria-labelledby="bf-colors-label">
                {colorCards.map((card) => {
                  const active = form.colors.includes(card.id)
                  return (
                    <button
                      key={card.id} type="button"
                      aria-pressed={active}
                      onClick={() => toggle('colors', card.id)}
                      className={cardClass(active)}
                    >
                      <div className="flex gap-1.5 mb-3">
                        {card.swatches.map((hex, i) => (
                          <div
                            key={i}
                            className="h-7 flex-1 rounded-md border border-maze-cream/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <p className="text-sm font-semibold leading-snug text-maze-cream mb-0.5 break-words hyphens-auto">
                        {card.label}
                      </p>
                      <p className="text-xs text-maze-muted leading-snug">{card.desc}</p>
                      {active && <Check />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label htmlFor="bf-reflinks" className="field-label">{t('fields.refLinks')}</label>
              <textarea
                id="bf-reflinks" rows={3}
                placeholder={t('fields.refLinksPlaceholder')}
                value={form.refLinks} onChange={(e) => set('refLinks', e.target.value)}
                className="field"
              />
            </div>

            {navButtons()}
          </div>
        )}

        {/* ── Step 4 ── */}
        {step === 4 && (
          <form onSubmit={handleSubmit} noValidate>
            {/* Honeypot */}
            <div
              aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}
            >
              <label>
                Leave empty
                <input
                  type="text" tabIndex={-1} autoComplete="off"
                  value={form.hp} onChange={(e) => set('hp', e.target.value)}
                />
              </label>
            </div>

            <div className="space-y-7">
              <div>
                <p id="timeline-label" className="field-label mb-3">{t('fields.timeline')}</p>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="timeline-label">
                  {timelines.map((tl) => (
                    <button
                      key={tl} type="button" aria-pressed={form.timeline === tl}
                      onClick={() => set('timeline', tl)}
                      className="chip"
                    >
                      {tl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p id="budget-label" className="field-label mb-3">{t('fields.budget')}</p>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="budget-label">
                  {budgets.map((b) => (
                    <button
                      key={b} type="button" aria-pressed={form.budget === b}
                      onClick={() => set('budget', b)}
                      className="chip"
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="bf-source" className="field-label">{t('fields.source')}</label>
                <input
                  id="bf-source" type="text"
                  placeholder={t('fields.sourcePlaceholder')}
                  value={form.source} onChange={(e) => set('source', e.target.value)}
                  className="field"
                />
              </div>

              <div>
                <label htmlFor="bf-notes" className="field-label">{t('fields.notes')}</label>
                <textarea
                  id="bf-notes" rows={4}
                  placeholder={t('fields.notesPlaceholder')}
                  value={form.notes} onChange={(e) => set('notes', e.target.value)}
                  className="field"
                />
              </div>

              {/* On a narrow screen the sheet is not beside the form. It is
                  here instead, to check before sending. */}
              <div data-brief-sheet className="lg:hidden">
                <p className="field-label mb-4">{t('sheet.review')}</p>
                <BriefSheet {...sheetProps} className="max-w-md" />
              </div>

              {navButtons(true)}
            </div>
          </form>
        )}
      </div>

      {/* The brief so far, as a document. It stays in view while the
          steps scroll past it. */}
      <aside
        data-brief-sheet
        aria-label={t('sheet.aria')}
        className="hidden lg:block lg:sticky lg:top-28 lg:self-start"
      >
        <BriefSheet {...sheetProps} />
      </aside>
    </div>
  )
}
