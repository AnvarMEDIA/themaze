import { notFound }    from 'next/navigation'
import { ProjectForm } from '@/components/admin/ProjectForm'
import { getProjectById } from '@/lib/portfolio'
import { captionOf } from '@/lib/imageCaptions'
import { SITE_LOCALES } from '@/lib/locale'

export const dynamic = 'force-dynamic'

interface Props {
  params: { id: string }
}

export default async function EditProjectPage({ params }: Props) {
  const project = await getProjectById(params.id)
  if (!project) notFound()

  return (
    <ProjectForm
      project={project}
      // What the site says about each picture while the form's own field is empty.
      captions={Object.fromEntries([project.coverImage, ...project.images].map((url) =>
        [url, Object.fromEntries(SITE_LOCALES.map((l) => [l, captionOf(url, l)]))]))}
    />
  )
}
