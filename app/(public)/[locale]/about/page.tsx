import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { AboutStats } from '@/components/about/AboutStats'
import { Link } from '@/i18n/navigation'
import { sitePartners, siteStats, siteTeam } from '@/lib/published'
import { ABOUT_PAGE_STAT_IDS, localizeStats } from '@/lib/homeStats'
import Image from 'next/image'
import { JsonLd } from '@/components/JsonLd'
import { aboutPageJsonLd, breadcrumbJsonLd, homeCrumb } from '@/lib/jsonLd'
import { pageMeta } from '@/lib/pageMeta'
import { PageQuestions } from '@/components/PageQuestions'
import { Reveal } from '@/components/ui/Reveal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionHead } from '@/components/ui/SectionHead'
import { PartnersSection } from '@/components/home/PartnersSection'
import { Arrow } from '@/components/ui/Arrow'
import { localized, pick } from '@/lib/locale'

interface Props {
  params: { locale: string }
}

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'aboutPage' })
  return pageMeta({
    locale,
    path: 'about',
    title: t('metaTitle'),
    description: t('metaDesc'),
  })
}

export default async function AboutPage({ params: { locale } }: Props) {
  setRequestLocale(locale)
  // The client list is the partners managed in the admin — the same list
  // the homepage shows. It used to be twelve names typed into this file,
  // half of them the sample projects the site shipped with.
  const [t, team, partners, numbers] = await Promise.all([
    getTranslations({ locale, namespace: 'aboutPage' }),
    siteTeam(),
    sitePartners(),
    siteStats(),
  ])
  const values = t.raw('values') as { title: string; body: string }[]
  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    { name: pick(locale, { en: 'About', ru: 'О нас', uz: 'Biz haqimizda' }), url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'}${locale === 'en' ? '' : '/' + locale}/about` },
  ])

  return (
    <div>
      <JsonLd data={[crumbs, aboutPageJsonLd(team, locale)]} />
      <PageHeader label={t('heroLabel')} title={t('heroHeading')} sub={t('heroSub')} />

      {/* Stats: the same numbers as the homepage, edited in the admin */}
      <AboutStats stats={localizeStats(numbers, locale, ABOUT_PAGE_STAT_IDS)} />

      {/* Story + Values */}
      <section className="px-6 md:px-10 py-20 md:py-28">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-14">
          <div>
            <Reveal><h2 className="display-md text-maze-cream mb-7">{t('storyHeading')}</h2></Reveal>
            <div className="space-y-5 body-lg text-maze-muted max-w-xl">
              <p>{t('story1')}</p>
              <p>{t('story2')}</p>
              <p>{t('story3')}</p>
            </div>
          </div>
          <div>
            <Reveal><h2 className="display-md text-maze-cream mb-7">{t('valuesHeading')}</h2></Reveal>
            {/* Lines, not boxes: a box that lit up under the mouse looked like something to press. */}
            <dl className="divide-y divide-maze-border border-y border-maze-border">
              {values.map((v) => (
                <div key={v.title} className="py-5">
                  <dt className="text-lg font-semibold leading-snug text-maze-cream mb-1">{v.title}</dt>
                  <dd className="body-lg text-maze-muted">{v.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <SectionHead title={t('teamHeading')} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {team.map((member) => {
              const role = localized(locale, member.role, member.roleRu, member.roleUz)
              const bio  = localized(locale, member.bio,  member.bioRu,  member.bioUz)
              const initials = member.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
              return (
                <div key={member.id}>
                  <div className="aspect-square rounded-xl bg-maze-dark border border-maze-border mb-5 overflow-hidden relative">
                    {member.photo ? (
                      <Image
                        src={member.photo}
                        alt={member.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-4xl font-black text-maze-muted">{initials}</span>
                      </div>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold leading-snug text-maze-cream">{member.name}</h3>
                  <p className="text-sm font-medium text-maze-cream mt-1">{role}</p>
                  {bio && <p className="text-maze-muted leading-relaxed mt-2">{bio}</p>}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Clients: the same grid as on the homepage */}
      <PartnersSection partners={partners} heading={t('trustedBy')} />

      <PageQuestions path="about" locale={locale} />

      {/* CTA */}
      <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border text-center">
        <Reveal><h2 className="display-md text-maze-cream mb-7">{t('readyLabel')}</h2></Reveal>
        <Link href="/contact" className="btn btn-primary">
          {t('readyCta')}
          <Arrow direction="up-right" className="btn-arrow" />
        </Link>
      </section>
    </div>
  )
}
