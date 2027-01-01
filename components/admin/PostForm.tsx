'use client'

import { useSay } from '@/components/admin/lang'
import { AREA, Button, Chip, FIELD, Fold, Labelled, Notice, PAGE, PageTitle, Panel, PanelHead, cx, segment } from '@/components/admin/ui'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { FileUpload } from './FileUpload'
import { ImageInsertButton } from './ImageInsertButton'
import type { Post } from '@/lib/posts'
import { slugify } from '@/lib/utils'
import { SERVICE_SLUGS } from '@/lib/services'
import { postLocales } from '@/lib/postText'

type FormState = Omit<Post, 'id' | 'createdAt' | 'updatedAt'>

const EMPTY: FormState = {
  slug: '', title: '', titleRu: '', titleUz: '',
  excerpt: '', excerptRu: '', excerptUz: '',
  body: '', bodyRu: '', bodyUz: '',
  coverImage: '',
  author: 'MAZE Studio',
  tags: [],
  services: [],
  status: 'draft',
  publishedAt: new Date().toISOString(),
}

/** The article in each language: its own title, summary and text. */
const TEXTS = [
  { title: 'titleRu', excerpt: 'excerptRu', body: 'bodyRu', ref: 1, language: ['Russian', 'Русский'], hint: 'Почему мы делаем ребрендинг', sample: '## Заголовок\n\nПишите на **markdown**…' },
  { title: 'titleUz', excerpt: 'excerptUz', body: 'bodyUz', ref: 2, language: ['Uzbek', 'Узбекский'], hint: 'Nega biz rebrending qilamiz', sample: '## Sarlavha\n\n**markdown** formatida yozing…' },
  { title: 'title', excerpt: 'excerpt', body: 'body', ref: 0, language: ['English', 'Английский'], hint: 'Why we rebrand', sample: '## Heading\n\nWrite in **markdown**…' },
] as const

interface Props {
  post?: Post
}

export function PostForm({ post }: Props) {
  const say = useSay()
  const router = useRouter()
  const isEdit = !!post
  const [form, setForm]     = useState<FormState>(post ? { ...EMPTY, ...post } : EMPTY)
  const [loading, setLoading] = useState(false)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'title' && !isEdit ? { slug: slugify(String(value)) } : {}),
    }))

  const bodyRef   = useRef<HTMLTextAreaElement>(null)
  const bodyRuRef = useRef<HTMLTextAreaElement>(null)
  const bodyUzRef = useRef<HTMLTextAreaElement>(null)
  const refs = [bodyRef, bodyRuRef, bodyUzRef] as const

  /** Splice a Markdown image tag into a body field at the caret. */
  const insertImage = (
    field: 'body' | 'bodyRu' | 'bodyUz',
    ref: React.RefObject<HTMLTextAreaElement>,
    url: string,
  ) => {
    const md = `\n\n![](${url})\n\n`
    const el = ref.current
    if (!el) {
      set(field, (form[field] || '') + md)
      return
    }
    const start = el.selectionStart ?? el.value.length
    const end   = el.selectionEnd ?? el.value.length
    set(field, el.value.slice(0, start) + md + el.value.slice(end))
    // Restore focus with the caret between the ![ ] brackets so the
    // editor can immediately type the alt text.
    requestAnimationFrame(() => {
      el.focus()
      const caret = start + 4
      el.setSelectionRange(caret, caret)
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const url    = isEdit ? `/api/insights/${post!.id}` : '/api/insights'
      const method = isEdit ? 'PATCH' : 'POST'
      const res    = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const d = await res.json() as { error?: string }
        throw new Error(d.error ?? say('Save failed', 'Не удалось сохранить'))
      }
      toast.success(isEdit ? say('The post is saved', 'Статья сохранена') : say('The post is created', 'Статья создана'))
      router.push('/admin/insights')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Save failed', 'Не удалось сохранить'))
    } finally {
      setLoading(false)
    }
  }

  const languages = postLocales(form)
  /** The switch only fills in the form: until it is saved, the site keeps the old status. */
  const statusUnsaved = form.status !== (post?.status ?? 'draft')
  const save = loading ? say('Saving…', 'Сохраняю…') : isEdit ? say('Save', 'Сохранить') : say('Create', 'Создать')

  return (
    <form onSubmit={submit} className={PAGE}>
      <PageTitle
        back={{ href: '/admin/insights', name: say('Insights', 'Статьи') }}
        title={isEdit ? form.titleRu || form.title || form.titleUz || form.slug : say('New post', 'Новая статья')}
        hint={languages.length
          ? say(`Has a title and a text in ${languages.join(', ').toUpperCase()}: the page exists only there.`, `Заголовок и текст есть на ${languages.join(', ').toUpperCase()}: только там и будет страница.`)
          : say('Needs a title and a text in at least one language to be published.', 'Чтобы опубликовать, нужны заголовок и текст хотя бы на одном языке.')}
        action={<>
          <span className="flex gap-1 rounded-adm bg-adm-panel/70 p-[3px]" role="group" aria-label={say('Status', 'Статус')}>
            {(['draft', 'published'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={form.status === s} onClick={() => set('status', s)} className={segment(form.status === s, '!px-3.5')}>
                {s === 'draft' ? say('Draft', 'Черновик') : say('Published', 'Опубликована')}
              </button>
            ))}
          </span>
          <Button type="submit" disabled={loading}>{save}</Button>
        </>}
      />

      {statusUnsaved && (
        <div role="status">
          <Notice action={<Button type="submit" disabled={loading}>{loading ? say('Saving…', 'Сохраняю…') : form.status === 'published' ? say('Publish now', 'Опубликовать') : say('Take off the site', 'Снять с сайта')}</Button>}>
            {form.status === 'published'
              ? say('Not on the site yet. Save to publish it.', 'На сайте её ещё нет. Сохраните, чтобы опубликовать.')
              : say('Still on the site. Save to take it off.', 'Она ещё на сайте. Сохраните, чтобы снять.')}
          </Notice>
        </div>
      )}

      <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-2">
          {TEXTS.map(({ title, excerpt, body, language, hint, sample, ref }) => (
            <Fold
              key={body}
              title={say(language[0], language[1])}
              // Open where there is a text already; a new article starts in Russian.
              open={post ? Boolean(post[body] || post[title]) : body === 'bodyRu'}
            >
              <Labelled label={say('Title', 'Заголовок')}>
                <input placeholder={hint} value={form[title] ?? ''} onChange={(e) => set(title, e.target.value)} className={FIELD} />
              </Labelled>
              <Labelled label={say('In short', 'Коротко')} hint={say('One or two sentences: under the title, in the list and in search results', 'Одно-два предложения: под заголовком, в списке и в поиске')}>
                <textarea rows={3} value={form[excerpt] ?? ''} onChange={(e) => set(excerpt, e.target.value)} className={AREA} />
              </Labelled>
              <Labelled label={say('Text', 'Текст')} group>
                <ImageInsertButton onInsert={(url) => insertImage(body, refs[ref], url)} />
                <textarea
                  ref={refs[ref]}
                  rows={18}
                  aria-label={`${say('Text', 'Текст')}, ${say(language[0], language[1])}`}
                  placeholder={sample}
                  value={form[body] ?? ''}
                  onChange={(e) => set(body, e.target.value)}
                  className={cx(AREA, 'font-mono !text-[13px]')}
                />
              </Labelled>
            </Fold>
          ))}
        </div>

        <div className="min-w-0 space-y-2">
          <Panel>
            <PanelHead className="mb-5" title={say('The page', 'Страница')} />
            <div className="space-y-4">
              <Labelled label={say('Address *', 'Адрес *')}>
                <input required placeholder="why-we-rebrand" value={form.slug} onChange={(e) => set('slug', e.target.value)} className={FIELD} />
              </Labelled>
              <Labelled label={say('Author', 'Автор')}>
                <input value={form.author} onChange={(e) => set('author', e.target.value)} className={FIELD} />
              </Labelled>
              <Labelled label={say('Date of publication', 'Дата публикации')}>
                <input type="datetime-local" value={form.publishedAt.slice(0, 16)} onChange={(e) => set('publishedAt', new Date(e.target.value).toISOString())} className={FIELD} />
              </Labelled>
              <Labelled label={say('Tags, separated by commas', 'Теги через запятую')} hint={say('Not shown on the page: they pick the related cases and articles', 'На странице не видны: по ним подбираются похожие кейсы и статьи')}>
                <input placeholder="branding, strategy, typography" value={form.tags.join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} className={FIELD} />
              </Labelled>
              <Labelled label={say('Services under the article', 'Услуги под статьёй')} hint={say('Up to 3 are shown', 'Показываются до трёх')} group>
                <div className="flex flex-wrap gap-1">
                  {SERVICE_SLUGS.map((s) => {
                    const on = form.services?.includes(s) ?? false
                    return (
                      <Chip key={s} on={on} onClick={() => set('services', on ? form.services?.filter((x) => x !== s) : [...(form.services ?? []), s].slice(-5))}>{s}</Chip>
                    )
                  })}
                </div>
              </Labelled>
            </div>
          </Panel>
          <Panel>
            <FileUpload label={say('Cover', 'Обложка')} value={form.coverImage} onChange={(url) => set('coverImage', url)} />
          </Panel>
          <Panel>
            <PanelHead className="mb-2" title={say('How to write the text', 'Как оформить текст')} />
            <p className="text-[12px] leading-relaxed text-adm-dim">
              {say(
                'Markdown: headings, **bold**, *italic*, [links](url), ![pictures](url), lists, tables, quotes, `code`, --- a line. The contents are made from the ## headings when there are three or more. Links to this site go without a language: [text](/services/logo). The answer itself, 40–60 words, opens the text.',
                'Markdown: заголовки, **жирный**, *курсив*, [ссылки](url), ![картинки](url), списки, таблицы, цитаты, `код`, --- черта. Оглавление собирается из заголовков ##, когда их три и больше. Ссылки на этот сайт пишутся без языка: [текст](/services/logo). Сам ответ, 40–60 слов, открывает текст.',
              )}
            </p>
          </Panel>
        </div>
      </div>
    </form>
  )
}
