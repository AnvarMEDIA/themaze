import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { Arrow } from '@/components/ui/Arrow'
import { projectText } from '@/lib/projectText'
import type { LogoWork } from '@/lib/logoWork'
import type { LogoBlocks } from '@/lib/serviceContent'

/** Six logos from the cases, each under the kind of logo it is. */
export function LogoWorks({ works, text, locale }: { works: LogoWork[]; text: LogoBlocks['works']; locale: string }) {
  if (works.length === 0) return null
  return (
    <section className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
      <div className="max-w-[1440px] mx-auto">
        <h2 className="display-md text-maze-cream mb-5 max-w-3xl">{text.heading}</h2>
        <p className="body-lg text-maze-muted mb-12 max-w-2xl leading-relaxed">{text.sub}</p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10">
          {works.map(({ project, image, kind }) => {
            const { title } = projectText(project, locale)
            return (
              <li key={project.id}>
                <Link href={`/portfolio/${project.slug}`} className="group block" data-cursor="view">
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-maze-gray mb-4">
                    <Image
                      src={image}
                      alt={text.alt.replace('{name}', title)}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105"
                    />
                  </div>
                  <h3 className="font-semibold text-maze-cream transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-maze-lime">{title}</h3>
                  {kind && <p className="label-sm text-maze-muted mt-1">{text.kinds[kind]}</p>}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/**
 * A logo against a visual identity, side by side. A table: on a phone each
 * row's name goes above its two cells, which stand next to each other.
 */
export function LogoCompare({ text }: { text: LogoBlocks['compare'] }) {
  return (
    <section className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
      <div className="max-w-[1100px] mx-auto">
        <h2 className="display-md text-maze-cream mb-5">{text.heading}</h2>
        <p className="body-lg text-maze-muted mb-10 md:mb-14 max-w-3xl leading-relaxed">{text.lead}</p>
        <table className="block md:table w-full text-left border-collapse">
          <thead className="sr-only md:not-sr-only md:table-header-group">
            <tr className="border-b border-maze-border">
              <td className="w-1/5" />
              <th scope="col" className="heading-md text-maze-cream font-semibold pb-5 pr-8 w-2/5">{text.logo}</th>
              <th scope="col" className="heading-md text-maze-cream font-semibold pb-5 w-2/5">{text.identity}</th>
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {text.rows.map((row) => (
              <tr key={row.label} className="grid grid-cols-2 gap-x-5 md:table-row py-6 md:py-0 border-t md:border-t-0 md:border-b border-maze-border align-top">
                <th scope="row" className="col-span-2 md:table-cell label-sm font-normal text-maze-lime pb-4 md:py-6 md:pr-8">{row.label}</th>
                {([['logo', text.logo], ['identity', text.identity]] as const).map(([key, name]) => (
                  <td key={key} className="md:table-cell text-maze-cream leading-relaxed md:py-6 md:pr-8 min-w-0">
                    <span aria-hidden="true" className="md:hidden block label-sm text-maze-muted mb-1.5">{name}</span>
                    {row[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <Link
          href="/services/identity"
          className="mt-10 inline-flex items-center gap-2 label-sm text-maze-muted hover:text-maze-lime transition-colors"
        >
          {text.link} <Arrow className="text-base" />
        </Link>
      </div>
    </section>
  )
}
