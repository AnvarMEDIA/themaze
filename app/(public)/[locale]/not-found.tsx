import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Arrow } from '@/components/ui/Arrow'
import { missingPage } from '@/lib/missingPage'

export const generateMetadata = ({ params }: { params?: { locale?: string } }) => missingPage(params?.locale)

/**
 * Per-locale 404 — rendered inside the public layout, so Navbar/Footer/
 * smooth scroll stay intact. Copy is kept deliberately short and visual.
 */
export default function LocaleNotFound() {
  // In the visitor's language — it used to be English on /ru too.
  const t = useTranslations('notFound')
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 md:px-10 py-32">
      <div className="max-w-xl text-center">
        <p className="label-sm text-maze-muted mb-6">{t('label')}</p>
        <h1 className="display-md text-maze-lime mb-6 leading-[0.9]">{t('heading')}</h1>
        <p className="body-lg text-maze-muted mb-10">{t('body')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            {t('home')}
            <Arrow className="btn-arrow" />
          </Link>
          <Link href="/portfolio" className="btn btn-outline">{t('work')}</Link>
        </div>
      </div>
    </div>
  )
}
