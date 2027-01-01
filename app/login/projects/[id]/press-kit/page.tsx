import { notFound } from 'next/navigation'
import { adminSay } from '@/lib/admin/lang.server'
import Link from 'next/link'
import { getProjectById } from '@/lib/portfolio'
import { buildPressKit } from '@/lib/pressKit'
import { PressKitInteractive } from '@/components/admin/PressKitInteractive'
import { Icon, button } from '@/components/admin/ui'

interface Props {
  params: { id: string }
}

export default async function PressKitPage({ params }: Props) {
  const say = adminSay()
  const project = await getProjectById(params.id)
  if (!project) notFound()
  const kit = buildPressKit(project, say)

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-4 sm:px-4 sm:py-5">
      <Link href="/login/projects" className={button('quiet', '-ml-3 mb-1 !px-3 text-[13px]')}><Icon name="caret-left" size={13} />{say('Projects', 'Проекты')}</Link>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[26px] sm:text-[30px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{say('Press kit:', 'Пресс-кит:')} {project.title}</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-adm-dim">
            {say('Captions to paste, share buttons and links to the places a case should be sent to. Search engines are told by themselves on publishing; this is for the sending by hand.', 'Готовые подписи, кнопки «Поделиться» и ссылки на площадки, куда стоит отправить кейс. Поисковикам сайт сообщает сам при публикации, а это для ручной рассылки.')}
          </p>
        </div>
        <a href={kit.publicUrl} target="_blank" rel="noopener noreferrer" className={button('pill')}>{say('Open on the site', 'Открыть на сайте')}<Icon name="arrow-up-right" size={14} /></a>
      </div>

      <PressKitInteractive kit={kit} />
    </div>
  )
}
