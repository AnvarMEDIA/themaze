import { Link } from '@/i18n/navigation'
import { Arrow } from '@/components/ui/Arrow'
import { serviceContent } from '@/lib/serviceContent'
import { RELATED_SERVICES, type ServiceSlug } from '@/lib/services'

/** The services that go with this one, each in a line. */
export function RelatedServices({ slug, locale, heading }: { slug: ServiceSlug; locale: string; heading: string }) {
  return (
    <section className="px-6 md:px-10 py-16 md:py-24">
      <div className="max-w-[1440px] mx-auto">
        <h2 className="heading-lg text-maze-cream mb-8">{heading}</h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-12 border-t border-maze-border md:border-t-0">
          {RELATED_SERVICES[slug].map((other) => {
            const { title, tagline } = serviceContent(locale, other)
            return (
              <li key={other} className="border-b md:border-b-0 md:border-t border-maze-border">
                <Link href={`/services/${other}`} className="group flex items-baseline justify-between gap-6 py-5 transition-transform duration-150 ease-out active:scale-[0.99]">
                  <span className="min-w-0">
                    <span className="block heading-md text-maze-cream transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-maze-lime">{title}</span>
                    <span className="block mt-1 text-maze-muted leading-relaxed">{tagline}</span>
                  </span>
                  <Arrow className="shrink-0 self-center text-xl text-maze-muted transition-transform duration-200 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-1" />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
