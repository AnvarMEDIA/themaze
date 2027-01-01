'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import toast from 'react-hot-toast'
import PhoneInput, { isValidPhoneNumber } from 'react-phone-number-input'
import flags from 'react-phone-number-input/flags'
import { SERVICE_SLUGS, isServiceSlug, type ServiceSlug } from '@/lib/services'
import { Arrow } from '@/components/ui/Arrow'
import { FormNeedsScript } from '@/components/ui/FormNeedsScript'
import { reportLead } from '@/lib/leadEvent'

/**
 * The service named in the address, `/contact?service=<slug>`: the "Enquire"
 * links on the service pages send one. It is read here, in the browser, as
 * the page itself is built once for every visitor and has no address query.
 */
function ServiceFromAddress({ onService }: { onService: (slug: ServiceSlug) => void }) {
  const slug = useSearchParams().get('service')
  useEffect(() => {
    if (slug && isServiceSlug(slug)) onService(slug)
    // Once per address: a service the visitor picks later is theirs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])
  return null
}

type FieldKey = 'name' | 'email' | 'phone' | 'message'

/**
 * @param initialService      the service to arrive with, on that service's page
 * @param serviceFromAddress  take it from the address instead (/contact)
 */
export function ContactForm({ initialService, serviceFromAddress }: { initialService?: ServiceSlug; serviceFromAddress?: boolean }) {
  const t       = useTranslations('contactPage.form')
  const tc      = useTranslations('servicesPage.cluster')
  const budgets = t.raw('budgets') as string[]

  // The services the site has pages for, by the names those pages use.
  // The list used to be the homepage's old six, two of which weren't services
  // the studio has a page for.
  const serviceOptions = SERVICE_SLUGS.map((slug) => tc(`${slug}.title`))
  const preset = initialService ? tc(`${initialService}.title`) : ''

  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    name: '', email: '', phone: '', company: '',
    service: preset, budget: '', message: '', website: '',
  })
  const mountedAt = useRef<number>(Date.now())

  const set = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const clear = () => {
    setForm({ name: '', email: '', phone: '', company: '', service: '', budget: '', message: '', website: '' })
    setTried(false)
    setLeft({})
  }

  /**
   * The form sets `noValidate` (the browser's own bubbles clash with the
   * design), so what is missing is said here, under the field it is missing
   * from. A required field complains after the first attempt to send; a
   * mistyped address or number, once the visitor has left it.
   */
  const errors: Partial<Record<FieldKey, string>> = {}
  if (!form.name.trim()) errors.name = t('nameRequired')
  if (!form.email.trim()) errors.email = t('emailRequired')
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = t('emailInvalid')
  if (form.phone && !isValidPhoneNumber(form.phone)) errors.phone = t('phoneInvalid')
  if (!form.message.trim()) errors.message = t('messageRequired')

  const [tried, setTried] = useState(false)
  const [left, setLeft]   = useState<Partial<Record<FieldKey, boolean>>>({})
  const shown = (key: FieldKey) => (tried || (left[key] && form[key].trim()) ? errors[key] : undefined)
  const leave = (key: FieldKey) => () => setLeft((prev) => ({ ...prev, [key]: true }))
  const mark  = (key: FieldKey) => (shown(key) ? { 'aria-invalid': true, 'aria-describedby': `cf-${key}-error` } as const : {})
  const error = (key: FieldKey) => shown(key) && <p id={`cf-${key}-error`} className="field-error">{shown(key)}</p>

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    const first = (['name', 'email', 'phone', 'message'] as const).find((key) => errors[key])
    if (first) {
      const el = document.getElementById(`cf-${first}`)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    setLoading(true)
    try {
      // Client-side timing check: humans take >2s to fill the form.
      // A submission in under 2s is almost certainly a bot.
      const elapsed = Date.now() - mountedAt.current
      if (elapsed < 2000) {
        toast.success(t('success'), { duration: 5000 })
        clear()
        return
      }

      const res = await fetch('/api/inquiries', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      })
      if (res.status === 429) {
        toast.error(t('tooMany'))
        return
      }
      if (!res.ok) throw new Error()
      // The server answers 201 to a filled honeypot too, and drops it: that
      // is a bot, and not a lead to report.
      if (!form.website.trim()) reportLead('contact')
      toast.success(t('success'), { duration: 5000 })
      clear()
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* Honeypot: hidden from real users, irresistible to bots */}
      <div
        aria-hidden="true"
        style={{ position: 'absolute', left: '-9999px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}
      >
        <label>
          Website (leave empty)
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => set('website', e.target.value)}
          />
        </label>
      </div>

      <FormNeedsScript />
      {serviceFromAddress && (
        // The boundary keeps the rest of the form in the page's HTML.
        <Suspense fallback={null}>
          <ServiceFromAddress onService={(slug) => set('service', tc(`${slug}.title`))} />
        </Suspense>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="cf-name" className="field-label">{t('name')} *</label>
          <input
            id="cf-name"
            type="text"
            required
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            className="field"
            {...mark('name')}
          />
          {error('name')}
        </div>
        <div>
          <label htmlFor="cf-email" className="field-label">{t('email')} *</label>
          <input
            id="cf-email"
            type="email"
            required
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            onBlur={leave('email')}
            className="field"
            {...mark('email')}
          />
          {error('email')}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="cf-phone" className="field-label">{t('phone')}</label>
          <PhoneInput
            id="cf-phone"
            international
            defaultCountry="UZ"
            flags={flags}
            value={form.phone}
            onChange={(v) => set('phone', v ?? '')}
            placeholder={t('phonePlaceholder')}
            onBlur={leave('phone')}
            className={`maze-phone ${shown('phone') ? 'maze-phone--invalid' : ''}`}
            numberInputProps={{ autoComplete: 'tel' }}
            {...mark('phone')}
          />
          {error('phone')}
        </div>
        <div>
          <label htmlFor="cf-company" className="field-label">{t('company')}</label>
          <input
            id="cf-company"
            type="text"
            autoComplete="organization"
            placeholder={t('companyPlaceholder')}
            value={form.company}
            onChange={(e) => set('company', e.target.value)}
            className="field"
          />
        </div>
      </div>

      <div>
        <label htmlFor="cf-service" className="field-label">{t('service')}</label>
        <div className="relative">
          <select
            id="cf-service"
            value={form.service}
            onChange={(e) => set('service', e.target.value)}
            className="field pr-11"
          >
            <option value="">{t('servicePlaceholder')}</option>
            {serviceOptions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-maze-cream">
            <path d="M3.5 6l4.5 4.5L12.5 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      <div>
        <span id="cf-budget-label" className="field-label">{t('budget')}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="cf-budget-label">
          {budgets.map((b) => (
            // A second tap takes the choice back: the budget is not a must.
            <button key={b} type="button" aria-pressed={form.budget === b} onClick={() => set('budget', form.budget === b ? '' : b)} className="chip">
              {b}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="cf-message" className="field-label">{t('message')} *</label>
        <textarea
          id="cf-message"
          required
          rows={5}
          placeholder={t('messagePlaceholder')}
          value={form.message}
          onChange={(e) => set('message', e.target.value)}
          className="field"
          {...mark('message')}
        />
        {error('message')}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary w-full min-h-[54px]"
      >
        {loading ? t('sending') : <>{t('send')}<Arrow direction="up-right" className="btn-arrow" /></>}
      </button>
    </form>
  )
}
