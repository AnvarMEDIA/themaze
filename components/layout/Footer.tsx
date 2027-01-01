'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { addressLine, COMPANY, type Company } from '@/lib/company'
import { pick } from '@/lib/locale'
import { SERVICE_SLUGS } from '@/lib/services'
import { resetConsent } from '@/lib/consent'
import { Arrow } from '@/components/ui/Arrow'

// ─── Social icon SVGs ─────────────────────────────────────────────────────────
function IconInstagram() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
      <circle cx="12" cy="12" r="4"/>
      <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" stroke="none"/>
    </svg>
  )
}

function IconBehance() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.969 16.927a2.561 2.561 0 0 0 1.901.677 2.501 2.501 0 0 0 1.531-.475c.362-.235.636-.584.779-.99h2.585a5.091 5.091 0 0 1-1.9 2.896 5.292 5.292 0 0 1-3.091.88 5.839 5.839 0 0 1-2.284-.433 4.871 4.871 0 0 1-1.723-1.211 5.657 5.657 0 0 1-1.08-1.874 7.057 7.057 0 0 1-.383-2.393c-.005-.8.129-1.595.396-2.349a5.313 5.313 0 0 1 5.088-3.604 4.87 4.87 0 0 1 2.376.563c.661.362 1.231.87 1.668 1.485a6.2 6.2 0 0 1 .943 2.133c.194.821.263 1.666.205 2.508h-7.699c-.063.79.184 1.574.688 2.187ZM6.947 4.084a8.065 8.065 0 0 1 1.928.198 4.29 4.29 0 0 1 1.49.638c.418.303.748.711.958 1.182.241.579.357 1.203.341 1.83a3.506 3.506 0 0 1-.506 1.961 3.726 3.726 0 0 1-1.503 1.287 3.588 3.588 0 0 1 2.027 1.437c.464.747.697 1.615.67 2.494a4.593 4.593 0 0 1-.423 2.032 3.945 3.945 0 0 1-1.163 1.413 5.114 5.114 0 0 1-1.683.807 7.135 7.135 0 0 1-1.928.259H0V4.084h6.947Zm-.235 12.9c.308.004.616-.029.916-.099a2.18 2.18 0 0 0 .766-.332c.228-.158.411-.371.534-.619.142-.317.208-.663.191-1.009a2.08 2.08 0 0 0-.642-1.715 2.618 2.618 0 0 0-1.696-.505h-3.54v4.279h3.471Zm13.635-5.967a2.13 2.13 0 0 0-1.654-.619 2.336 2.336 0 0 0-1.163.259 2.474 2.474 0 0 0-.738.62 2.359 2.359 0 0 0-.396.792c-.074.239-.12.485-.137.734h4.769a3.239 3.239 0 0 0-.679-1.785l-.002-.001Zm-13.813-.648a2.254 2.254 0 0 0 1.423-.433c.399-.355.607-.88.56-1.413a1.916 1.916 0 0 0-.178-.891 1.298 1.298 0 0 0-.495-.533 1.851 1.851 0 0 0-.711-.274 3.966 3.966 0 0 0-.835-.073H3.241v3.631h3.293v-.014ZM21.62 5.122h-5.976v1.527h5.976V5.122Z"/>
    </svg>
  )
}

function IconLinkedIn() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/>
      <rect x="2" y="9" width="4" height="12"/>
      <circle cx="4" cy="4" r="2"/>
    </svg>
  )
}

function IconPhone() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.27h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.91a16 16 0 0 0 6.06 6.06l.92-.92a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 16.92z"/>
    </svg>
  )
}

function IconTelegram() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
    </svg>
  )
}

function IconWhatsApp() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/>
    </svg>
  )
}

function IconTwitterX() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  )
}


const SOCIAL_ICON: Record<string, () => React.ReactNode> = {
  Instagram: IconInstagram, Behance: IconBehance, LinkedIn: IconLinkedIn, Telegram: IconTelegram, 'X (Twitter)': IconTwitterX,
}

// 44px a line under a finger, closer together under a mouse.
const ROW = 'flex items-center gap-2.5 min-h-[44px] lg:min-h-[34px] text-sm leading-snug text-maze-muted hover:text-maze-cream transition-colors duration-200'

const LEGAL = 'inline-flex items-center min-h-[44px] lg:min-h-[32px] text-left hover:text-maze-cream transition-colors duration-200'

interface Props {
  company: Company
  /** The internship intake is open: its link joins the studio column. */
  internship?: boolean
}

export function Footer({ company, internship = false }: Props) {
  const locale      = useLocale()
  const t           = useTranslations('footer')
  const tLegal      = useTranslations('legal')
  const tService    = useTranslations('servicesPage.cluster')
  const currentYear = new Date().getFullYear()

  // Every service by its own name: whatever page a visitor or a crawler is on,
  // each of them is one step away.
  const serviceLinks = SERVICE_SLUGS.map((slug) => ({ href: `/services/${slug}`, label: tService(`${slug}.title`) }))

  // The portfolio and its indexed categories, apart from the services: these
  // show the work done, those say what the studio does.
  const workLinks = [
    { href: '/portfolio',                       label: t('nav.portfolio') },
    { href: '/portfolio/category/branding',     label: t('nav.branding') },
    { href: '/portfolio/category/identity',     label: t('nav.identity') },
    { href: '/portfolio/category/naming',       label: t('nav.naming') },
    { href: '/portfolio/category/packaging',    label: t('nav.packaging') },
    { href: '/portfolio/category/print',        label: t('nav.print') },
  ]

  const studioLinks = [
    { href: '/about',    label: t('nav.about') },
    { href: '/services', label: t('nav.services') },
    ...(internship ? [{ href: '/internship', label: t('nav.internship') }] : []),
    { href: '/contact',  label: t('nav.contact') },
  ]

  const { email, phone, telegram, whatsapp, office } = company

  return (
    <footer className="border-t border-maze-border bg-maze-black">

      {/* ── Contacts ─────────────────────────────────────────────────────────────
          Not one more "ready to start?": most pages end with that already. */}
      <div className="px-6 md:px-10 py-12 md:py-16 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-x-12 gap-y-5">
          <a href={`mailto:${email}`} className="group display-md text-maze-cream inline-flex items-center gap-3 min-h-[44px] self-start break-all">
            {email}
            <Arrow direction="up-right" className="btn-arrow text-[0.55em]" />
          </a>

          <ul className="flex flex-col sm:flex-row sm:flex-wrap gap-x-8">
            {([
              [phone.href, phone.text, <IconPhone key="i" />],
              [telegram.href, telegram.text, <IconTelegram key="i" />],
              // The word, not a number: it is usually the phone's own, shown just before.
              ...(whatsapp ? [[whatsapp.href, 'WhatsApp', <IconWhatsApp key="i" />] as const] : []),
            ] as const).map(([href, text, icon]) => (
              <li key={href}>
                <a
                  href={href}
                  {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="inline-flex items-center gap-3 min-h-[48px] text-lg md:text-xl font-semibold text-maze-cream underline decoration-transparent underline-offset-[6px] transition-[text-decoration-color] duration-200 hover:decoration-maze-cream"
                >
                  {icon}
                  {text}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ── Main links grid ─────────────────────────────────────────────────────── */}
      <div className="px-6 md:px-10 pt-14 md:pt-16 pb-10">
      <div className="max-w-[1440px] mx-auto grid grid-cols-2 lg:grid-cols-5 gap-x-6 md:gap-x-10 gap-y-10">

        {/* Logo + tagline — spans 2 cols on mobile */}
        <div className="col-span-2 lg:col-span-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={COMPANY.logo}
            alt="MAZE Studio"
            width={136}
            height={52}
            loading="lazy"
            className="logo-ink"
            style={{ height: '52px', width: 'auto' }}
          />
          <p className="mt-5 text-sm text-maze-muted leading-relaxed max-w-[200px] whitespace-pre-line">
            {t('tagline')}
          </p>
          {office && (
            <p className="mt-4 text-sm text-maze-muted leading-relaxed max-w-[200px]">
              <a href={office.mapUrl} target="_blank" rel="noopener noreferrer" className="link-underline hover:text-maze-cream transition-colors duration-200">
                {addressLine(locale, office)}
              </a>
              {office.hours && <span className="block mt-1">{pick(locale, office.hours.text)}</span>}
            </p>
          )}
        </div>

        {([
          ['services', t('nav.services'), serviceLinks],
          ['work',     t('groups.Work'),   workLinks],
          ['studio',   t('groups.Studio'), studioLinks],
        ] as const).map(([id, heading, links]) => (
          <nav key={id} aria-labelledby={`footer-${id}`}>
            <p id={`footer-${id}`} className="text-sm font-semibold text-maze-cream mb-2 lg:mb-3">{heading}</p>
            <ul>
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={ROW}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {/* Social — with icons */}
        <div>
          <p className="text-sm font-semibold text-maze-cream mb-2 lg:mb-3">{t('groups.Social')}</p>
          <ul>
            {company.socials.map((link) => {
              const Icon = SOCIAL_ICON[link.label]
              return (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={ROW}
                  >
                    <span>{Icon && <Icon />}</span>
                    {link.label}
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      </div>

      {/* ── Bottom bar ──────────────────────────────────────────────────────────── */}
      <div className="px-6 md:px-10 py-4 border-t border-maze-border">
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-x-8 text-xs text-maze-muted">
          <p className="py-2">© {COMPANY.foundedIn}–{currentYear} {COMPANY.name}. {t('rights')}</p>
          <nav className="flex flex-wrap gap-x-5">
            {(['privacy', 'terms', 'cookies'] as const).map((doc) => (
              <Link key={doc} href={`/legal/${doc}`} className={LEGAL}>{tLegal(`${doc}.title`)}</Link>
            ))}
            <button type="button" onClick={() => resetConsent()} className={LEGAL}>{tLegal('cookieSettings')}</button>
          </nav>
          <p className="py-2">{t('builtBy')}</p>
        </div>
      </div>
    </footer>
  )
}
