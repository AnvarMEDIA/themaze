import { ServiceCoversOverview } from '@/components/admin/services/ServiceCoversOverview'
import { getServiceCovers, serviceTitles } from '@/lib/serviceCovers'
import { SERVICE_SLUGS } from '@/lib/services'

export const dynamic = 'force-dynamic'

/** Admin → Услуги: the services' covers, and many loaded at once. */
export default async function AdminServicesPage() {
  const covers = await getServiceCovers()
  const items = SERVICE_SLUGS.map((slug) => ({ slug, title: serviceTitles(slug), cover: covers[slug] }))
  return <ServiceCoversOverview items={items} />
}
