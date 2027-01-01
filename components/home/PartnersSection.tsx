import Image from 'next/image'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHead } from '@/components/ui/SectionHead'
import type { Partner } from '@/lib/partners'
import { cn } from '@/lib/utils'

/** One client: the logo, or the name until there is one. A link if they have a site. */
function Tile({ partner }: { partner: Partner }) {
  const box = 'group flex items-center justify-center bg-maze-black p-6 h-32'
  const inside = partner.logo ? (
    <span className="relative block h-11 w-[130px] grayscale opacity-70 transition-[opacity,filter] duration-200 group-hover:opacity-100 group-hover:grayscale-0">
      <Image
        src={partner.logo}
        alt={partner.name}
        fill
        sizes="130px"
        className="object-contain"
        unoptimized={partner.logo.endsWith('.svg')}
      />
    </span>
  ) : (
    <span className="text-sm font-semibold leading-snug text-center text-maze-muted transition-colors duration-200 group-hover:text-maze-cream">
      {partner.name}
    </span>
  )

  return partner.url ? (
    <a href={partner.url} target="_blank" rel="noopener noreferrer" aria-label={partner.name} className={cn(box, 'transition-colors duration-200 hover:bg-maze-dark')}>
      {inside}
    </a>
  ) : <div className={box}>{inside}</div>
}

/** The clients in a ruled grid: on the homepage and on the About page. */
export function PartnerGrid({ partners }: { partners: Partner[] }) {
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px border border-maze-border rounded-2xl overflow-hidden bg-maze-border">
      {partners.map((partner) => <li key={partner.id}><Tile partner={partner} /></li>)}
    </ul>
  )
}

export function PartnersSection({ partners, heading }: { partners: Partner[]; heading: string }) {
  if (partners.length === 0) return null

  return (
    <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border">
      <div className="max-w-[1440px] mx-auto">
        <SectionHead title={heading} />
        <Reveal><PartnerGrid partners={partners} /></Reveal>
      </div>
    </section>
  )
}
