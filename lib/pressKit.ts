import type { Say } from './admin/lang'
import type { Project } from './types'
import { CATEGORY_LABELS } from './utils'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'

export interface PressKitSnippet {
  label:   string
  text:    string
  /** When set, the snippet has hashtags or copy targeted to this platform. */
  hint?:   string
}

export interface PressKitData {
  project:    Project
  publicUrl:  string
  hashtags:   string[]
  snippets:   PressKitSnippet[]
  shareLinks: Array<{ label: string; href: string; note?: string }>
  submitLinks: Array<{ label: string; href: string; note?: string }>
}

function categoriesLabel(cats: string[]): string {
  return cats.map((c) => CATEGORY_LABELS[c as keyof typeof CATEGORY_LABELS] ?? c).join(' · ')
}

function buildHashtags(project: Project): string[] {
  const fromCat = project.categories.map((c) => CATEGORY_LABELS[c as keyof typeof CATEGORY_LABELS] ?? c)
  const fromTag = project.tags ?? []
  const out = new Set<string>([
    'MAZEStudio',
    ...fromCat.map((c) => c.replace(/[\s/]+/g, '')),
    ...fromTag.map((t) => t.replace(/[\s/]+/g, '')),
    'Tashkent',
    'Uzbekistan',
    'BrandIdentity',
    'GraphicDesign',
  ])
  return Array.from(out).slice(0, 8).map((t) => `#${t}`)
}

/** The captions are in the language they are posted in; `say` names them in the panel's. */
export function buildPressKit(project: Project, say: Say): PressKitData {
  const url = `${SITE_URL}/portfolio/${project.slug}`
  const catText = categoriesLabel(project.categories)
  const hashtags = buildHashtags(project)
  const hashtagLine = hashtags.join(' ')

  const short = project.shortDescription || project.description.slice(0, 200)
  const shortRu = project.shortDescriptionRu || (project.descriptionRu ?? '').slice(0, 200)

  const behanceEn = [
    `${project.title} — ${catText} for ${project.client}.`,
    '',
    project.description || short,
    '',
    project.results ? `Results: ${project.results}` : '',
    '',
    `Designed by MAZE Studio, Tashkent. See more: ${SITE_URL}/portfolio`,
    '',
    hashtagLine,
  ].filter(Boolean).join('\n').trim()

  const behanceRu = [
    `${project.titleRu || project.title} — ${catText} для ${project.client}.`,
    '',
    project.descriptionRu || shortRu,
    '',
    project.resultsRu ? `Результат: ${project.resultsRu}` : '',
    '',
    `Студия MAZE, Ташкент. Ещё работы: ${SITE_URL}/portfolio`,
    '',
    hashtagLine,
  ].filter(Boolean).join('\n').trim()

  const linkedIn = [
    `New from the studio:`,
    `${project.title} — ${catText} for ${project.client}.`,
    '',
    short,
    '',
    `Case study → ${url}`,
    '',
    hashtagLine,
  ].filter(Boolean).join('\n').trim()

  const linkedInRu = [
    `Новый проект из студии:`,
    `${project.titleRu || project.title} — ${catText} для ${project.client}.`,
    '',
    shortRu,
    '',
    `Кейс → ${url}`,
    '',
    hashtagLine,
  ].filter(Boolean).join('\n').trim()

  const twitter = [
    `${project.title} — ${catText} for ${project.client} ↗`,
    short.length > 160 ? short.slice(0, 160) + '…' : short,
    url,
  ].filter(Boolean).join('\n').trim()

  const instagram = [
    `${project.title} — ${catText} for ${project.client}.`,
    '',
    short,
    '',
    'Link in bio.',
    '',
    hashtagLine,
  ].filter(Boolean).join('\n').trim()

  const instagramRu = [
    `${project.titleRu || project.title} — ${catText} для ${project.client}.`,
    '',
    shortRu,
    '',
    'Ссылка в био.',
    '',
    hashtagLine,
  ].filter(Boolean).join('\n').trim()

  const telegram = [
    `<b>${project.titleRu || project.title}</b>`,
    `${catText} · ${project.client}`,
    '',
    shortRu || short,
    '',
    `Кейс: ${url}`,
  ].join('\n').trim()

  const emailClient = [
    `Subject: Your case study is live — ${project.title}`,
    '',
    `Hi ${project.client.split(' ')[0]},`,
    '',
    `The case study for ${project.title} is now live on our portfolio:`,
    `${url}`,
    '',
    `Feel free to share it across your channels — the link is open to everyone.`,
    '',
    `Thanks again for trusting us with the project.`,
    '',
    `— MAZE Studio`,
  ].join('\n').trim()

  return {
    project,
    publicUrl: url,
    hashtags,
    snippets: [
      { label: say('Behance: description (EN)', 'Behance: описание (EN)'), text: behanceEn, hint: say('Paste into the description of the project', 'Вставьте в описание проекта') },
      { label: say('Behance: description (RU)', 'Behance: описание (RU)'), text: behanceRu },
      { label: say('LinkedIn: post (EN)', 'LinkedIn: пост (EN)'), text: linkedIn },
      { label: say('LinkedIn: post (RU)', 'LinkedIn: пост (RU)'), text: linkedInRu },
      { label: 'X / Twitter (EN)', text: twitter },
      { label: say('Instagram: caption (EN)', 'Instagram: подпись (EN)'), text: instagram },
      { label: say('Instagram: caption (RU)', 'Instagram: подпись (RU)'), text: instagramRu },
      { label: 'Telegram (RU, HTML)', text: telegram, hint: say('Telegram shows <b> as bold', 'Telegram показывает <b> жирным') },
      { label: say('Letter to the client', 'Письмо клиенту'), text: emailClient },
    ],
    shareLinks: [
      {
        label: 'X',
        href:  `https://twitter.com/intent/tweet?text=${encodeURIComponent(project.title + ' — case study')}&url=${encodeURIComponent(url)}`,
      },
      {
        label: 'LinkedIn',
        href:  `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
      },
      {
        label: 'Facebook',
        href:  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      },
      {
        label: 'Telegram',
        href:  `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(project.title)}`,
      },
      {
        label: 'WhatsApp',
        href:  `https://api.whatsapp.com/send?text=${encodeURIComponent(project.title + ' — ' + url)}`,
      },
      {
        label: 'VK',
        href:  `https://vk.com/share.php?url=${encodeURIComponent(url)}`,
      },
    ],
    submitLinks: [
      { label: say('Behance: new project', 'Behance: новый проект'), href: 'https://www.behance.net/portfolio/editor/new', note: say('Sign in, make a new project and paste the Behance text.', 'Войдите, создайте проект и вставьте текст для Behance.') },
      { label: say('Awwwards: submit', 'Awwwards: отправить'), href: 'https://www.awwwards.com/submit/', note: say('Free to submit; a review for the award is paid.', 'Отправить можно бесплатно, рассмотрение на награду платное.') },
      { label: 'Site Inspire', href: 'https://www.siteinspire.com/submit', note: say('A gallery with a very strict selection.', 'Галерея с очень строгим отбором.') },
      { label: 'Land-book', href: 'https://land-book.com/submit', note: say('Good for landing pages.', 'Хорошо подходит для лендингов.') },
      { label: 'CSS Design Awards', href: 'https://www.cssdesignawards.com/submissions', note: say('Send the site or the project.', 'Отправьте сайт или проект.') },
      { label: say('Dribbble: new shot', 'Dribbble: новый шот'), href: 'https://dribbble.com/uploads/new', note: say('Best for the main picture of the case.', 'Лучше всего для главной картинки кейса.') },
      { label: say('Google Search Console: request indexing', 'Google Search Console: запросить индексирование'), href: 'https://search.google.com/search-console/inspect', note: say('Paste the address of the case and press “Request indexing”.', 'Вставьте адрес кейса и нажмите «Запросить индексирование».') },
      { label: say('Yandex Webmaster: recrawl a page', 'Яндекс.Вебмастер: переобход страницы'), href: 'https://webmaster.yandex.ru/site/indexing/reindex/', note: say('Paste the address of the case into the form.', 'Вставьте адрес кейса в форму «Переобход страниц».') },
    ],
  }
}
