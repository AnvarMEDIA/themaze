'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import toast from 'react-hot-toast'
import PhoneInput, { isValidPhoneNumber } from 'react-phone-number-input'
import flags from 'react-phone-number-input/flags'
import { SERVICE_SLUGS, isServiceSlug, type ServiceSlug } from '@/lib/services'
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

  const phoneInvalid = form.phone.length > 0 && !isValidPhoneNumber(form.phone)

  /**
   * The form sets `noValidate` (the browser's default bubbles clash with the
   * design), so the required-field feedback has to be done here. Without this
   * an empty submit only produced a generic "something went wrong" toast from
   * the server's 400, with no hint about which field was at fault.
   * Returns true when the form is good to send.
   */
  const validate = (): boolean => {
    const focus = (id: string) => {
      const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null
      el?.focus()
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    if (!form.name.trim())    { toast.error(t('nameRequired'));    focus('cf-name');    return false }
    if (!form.email.trim())   { toast.error(t('emailRequired'));   focus('cf-email');   return false }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast.error(t('emailInvalid')); focus('cf-email'); return false
    }
    if (!form.message.trim()) { toast.error(t('messageRequired')); focus('cf-message'); return false }
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    if (phoneInvalid) {
      toast.error(t('phoneInvalid'))
      return
    }
    setLoading(true)
    try {
      // Client-side timing check: humans take >2s to fill the form.
      // A submission in under 2s is almost certainly a bot.
      const elapsed = Date.now() - mountedAt.current
      if (elapsed < 2000) {
        toast.success(t('success'), { duration: 5000 })
        setForm({ name: '', email: '', phone: '', company: '', service: '', budget: '', message: '', website: '' })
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
      setForm({ name: '', email: '', phone: '', company: '', service: '', budget: '', message: '', website: '' })
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full bg-transparent border border-maze-border rounded-lg px-4 py-3.5 body-lg text-maze-cream placeholder:text-maze-muted focus:outline-none focus:border-maze-lime transition-colors duration-200'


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
          <label htmlFor="cf-name" className="label-sm text-maze-muted block mb-2">{t('name')} *</label>
          <input
            id="cf-name"
            type="text"
            required
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="cf-email" className="label-sm text-maze-muted block mb-2">{t('email')} *</label>
          <input
            id="cf-email"
            type="email"
            required
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="cf-phone" className="label-sm text-maze-muted block mb-2">{t('phone')}</label>
          <PhoneInput
            id="cf-phone"
            international
            defaultCountry="UZ"
            flags={flags}
            value={form.phone}
            onChange={(v) => set('phone', v ?? '')}
            placeholder={t('phonePlaceholder')}
            className={`maze-phone ${phoneInvalid ? 'maze-phone--invalid' : ''}`}
            numberInputProps={{ autoComplete: 'tel' }}
            aria-invalid={phoneInvalid || undefined}
            aria-describedby={phoneInvalid ? 'cf-phone-error' : undefined}
          />
          {phoneInvalid && (
            <p id="cf-phone-error" className="mt-1.5 text-xs text-red-400">
              {t('phoneInvalid')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="cf-company" className="label-sm text-maze-muted block mb-2">{t('company')}</label>
          <input
            id="cf-company"
            type="text"
            autoComplete="organization"
            placeholder={t('companyPlaceholder')}
            value={form.company}
            onChange={(e) => set('company', e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="cf-service" className="label-sm text-maze-muted block mb-2">{t('service')} *</label>
        <select
          id="cf-service"
          required
          value={form.service}
          onChange={(e) => set('service', e.target.value)}
          className={inputClass + ' appearance-none bg-maze-dark'}
        >
          <option value="" disabled>{t('servicePlaceholder')}</option>
          {serviceOptions.map((s) => (
            <option key={s} value={s} className="bg-maze-dark">{s}</option>
          ))}
        </select>
      </div>

      <div>
        <span id="cf-budget-label" className="label-sm text-maze-muted block mb-3">{t('budget')}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="cf-budget-label">
          {budgets.map((b) => {
            const active = form.budget === b
            return (
              <button
                key={b}
                type="button"
                aria-pressed={active}
                onClick={() => set('budget', b)}
                className={`label-sm px-4 py-2 border rounded-full transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-lime ${
                  active
                    ? 'border-maze-lime text-maze-ink bg-maze-lime'
                    : 'border-maze-border text-maze-muted hover:border-maze-cream hover:text-maze-cream'
                }`}
              >
                {b}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label htmlFor="cf-message" className="label-sm text-maze-muted block mb-2">{t('message')} *</label>
        <textarea
          id="cf-message"
          required
          rows={5}
          placeholder={t('messagePlaceholder')}
          value={form.message}
          onChange={(e) => set('message', e.target.value)}
          className={inputClass + ' resize-none'}
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-4 bg-maze-lime text-maze-ink font-bold rounded-full hover:bg-maze-paper transition-colors duration-200 disabled:opacity-60 disabled:cursor-not-allowed label-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-cream"
      >
        {loading ? t('sending') : `${t('send')} ↗`}
      </button>
    </form>
  )
}
