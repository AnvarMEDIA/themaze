import { Link } from '@/i18n/navigation'
import { Arrow } from '@/components/ui/Arrow'
import { serviceContent } from '@/lib/serviceContent'
import type { ServiceSlug } from '@/lib/services'
import { siteLocale } from '@/lib/locale'

/** The services an article is about, each a link to its page. */
export function ServiceLinks({ services, locale, heading }: { services: ServiceSlug[]; locale: string; heading: string }) {
  if (!services.length) return null
  return (
    <aside className="px-6 md:px-10 pb-20 md:pb-24">
      <div className="max-w-3xl mx-auto pt-12 border-t border-maze-border">
        <h2 className="heading-md text-maze-cream mb-6">{heading}</h2>
        <ul className="divide-y divide-maze-border">
          {services.map((slug) => {
            const { title, tagline } = serviceContent(siteLocale(locale), slug)
            return (
              <li key={slug}>
                <Link
                  href={`/services/${slug}`}
                  className="group flex items-baseline justify-between gap-6 py-4 transition-transform duration-150 ease-out active:scale-[0.99]"
                >
                  <span>
                    <span className="block font-semibold text-maze-cream transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-maze-lime">{title}</span>
                    <span className="block text-maze-muted mt-1">{tagline}</span>
                  </span>
                  <Arrow direction="right" className="shrink-0 text-base text-maze-muted transition-transform duration-200 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-1" />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </aside>
  )
}
