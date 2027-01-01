'use client'

import { useSay } from '@/components/admin/lang'
import { AREA, Button, Chip, FIELD, Fold, Labelled, PAGE, PageTitle, Panel, PanelHead, Switch, TILE, cx, segment } from '@/components/admin/ui'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { FileUpload }       from './FileUpload'
import { MultiImageUpload } from './MultiImageUpload'
import type { Project, ProjectCategory } from '@/lib/types'
import type { Two } from '@/lib/admin/lang'
import { slugify } from '@/lib/utils'

const CATEGORIES: { value: ProjectCategory; label: Two }[] = [
  { value: 'branding',   label: ['Branding', 'Брендинг'] },
  { value: 'rebranding', label: ['Rebranding', 'Ребрендинг'] },
  { value: 'identity',   label: ['Identity', 'Айдентика'] },
  { value: 'ui-ux',      label: ['UI / UX', 'UI / UX'] },
  { value: 'print',      label: ['Print', 'Принт'] },
  { value: 'motion',     label: ['Motion', 'Моушн'] },
  { value: 'strategy',   label: ['Strategy', 'Стратегия'] },
  { value: 'naming',     label: ['Naming', 'Нейминг'] },
  { value: 'packaging',  label: ['Packaging', 'Упаковка'] },
]

type FormState = Omit<Project, 'id' | 'createdAt' | 'updatedAt'>

const EMPTY: FormState = {
  slug: '', title: '', titleRu: '', titleUz: '', client: '', categories: [],
  year: new Date().getFullYear(),
  description: '', descriptionRu: '', descriptionUz: '',
  shortDescription: '', shortDescriptionRu: '', shortDescriptionUz: '',
  coverImage: '', images: [],
  tags: [], services: [], servicesRu: [], servicesUz: [],
  featured: false, accentColor: '#C8FF47',
  results: '', resultsRu: '', resultsUz: '',
  task: '', taskRu: '', taskUz: '',
  solution: '', solutionRu: '', solutionUz: '',
  duration: '', durationRu: '', durationUz: '',
  quote: '', quoteRu: '', quoteUz: '',
  quoteAuthor: '', quoteAuthorRu: '', quoteAuthorUz: '',
  quoteRole: '', quoteRoleRu: '', quoteRoleUz: '',
  status: 'published',
  showYear: true,
  imageAlts: {}, imageAltsRu: {}, imageAltsUz: {},
  metaTitle: '', metaTitleRu: '', metaTitleUz: '',
  metaDescription: '', metaDescriptionRu: '', metaDescriptionUz: '',
}

/** What a case says, each in three languages side by side. `rows` 0: one line. */
const TEXTS = [
  { key: 'title',            label: ['Title', 'Название'],                     rows: 0, max: undefined, hint: ['Название проекта', 'Project title', 'Loyiha nomi'] },
  { key: 'shortDescription', label: ['Short description', 'Краткое описание'], rows: 0, max: 500,       hint: ['Одна строка для карточки', 'One line for the card', 'Loyiha haqida bir qator'] },
  { key: 'description',      label: ['Full description', 'Полное описание'],   rows: 6, max: undefined, hint: ['Подробное описание проекта…', 'Detailed project description…', 'Loyihaning batafsil tavsifi…'] },
  { key: 'results',          label: ['Results', 'Результаты'],                 rows: 2, max: undefined, hint: ['Измеримые результаты…', 'Measurable results…', 'Oʻlchanadigan natijalar…'] },
] as const

/** What the client confirmed: optional, field by field. */
const FACTS = [
  { key: 'task',        label: ['Task', 'Задача'],                rows: 3, max: 2000, hint: ['С чем пришёл клиент', 'What the client came with', 'Mijoz nima bilan kelgan'] },
  { key: 'solution',    label: ['Solution', 'Решение'],           rows: 4, max: 3000, hint: ['Что сделали и почему так', 'What was done, and why', 'Nima qilindi va nega shunday'] },
  { key: 'duration',    label: ['Timeline', 'Срок'],              rows: 0, max: 100,  hint: ['Например: 6 недель', 'e.g. 6 weeks', 'Masalan: 6 hafta'] },
  { key: 'quote',       label: ['Client quote', 'Отзыв клиента'], rows: 3, max: 1500, hint: ['Слова клиента, без правок смысла', 'In the client’s own words', 'Mijozning oʻz soʻzlari'] },
  { key: 'quoteAuthor', label: ['Name', 'Имя'],                   rows: 0, max: 100,  hint: ['Кто это сказал', 'Who said it', 'Kim aytgan'] },
  { key: 'quoteRole',   label: ['Position', 'Должность'],         rows: 0, max: 150,  hint: ['Должность и компания', 'Position and company', 'Lavozimi va kompaniyasi'] },
] as const

/** The form's order of languages: Russian is written first, English is made from it. */
const IN = [['Ru', 'RU'], ['', 'EN'], ['Uz', 'UZ']] as const

const ALT_LANGS = [
  { key: 'imageAltsRu', lang: 'ru', label: 'RU' },
  { key: 'imageAlts',   lang: 'en', label: 'EN' },
  { key: 'imageAltsUz', lang: 'uz', label: 'UZ' },
] as const

interface Props {
  project?: Project
  /** What the site already says about each picture, by URL and language. */
  captions?: Record<string, Partial<Record<string, string>>>
}

/** Whether anything the client confirmed is already filled in, in any language. */
const hasFacts = (p?: Project) => !!p && (['task', 'solution', 'duration', 'quote'] as const)
  .some((k) => [p[k], p[`${k}Ru`], p[`${k}Uz`]].some((x) => x?.trim()))

export function ProjectForm({ project, captions = {} }: Props) {
  const say = useSay()
  const router    = useRouter()
  const isEdit    = !!project
  const [form, setForm]         = useState<FormState>(project ? { ...EMPTY, ...project } : EMPTY)
  const [loading, setLoading]   = useState(false)
  const [translating, setTranslating] = useState(false)
  const [generatingSeo, setGeneratingSeo] = useState(false)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'title' && !isEdit ? { slug: slugify(String(value)) } : {}),
    }))

  const setStr = (key: keyof FormState, val: string) => {
    const arrayKeys: (keyof FormState)[] = ['tags', 'services', 'servicesRu', 'servicesUz', 'images']
    if (arrayKeys.includes(key)) {
      setForm((prev) => ({
        ...prev,
        [key]: val.split('\n').map((s) => s.trim()).filter(Boolean),
      }))
    } else {
      setForm((prev) => ({ ...prev, [key]: val }))
    }
  }

  const handleTranslate = async () => {
    if (!form.titleRu && !form.descriptionRu && !form.shortDescriptionRu) {
      toast.error(say('Fill in the Russian fields first', 'Заполните поля на русском перед переводом'))
      return
    }
    setTranslating(true)
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title:            form.titleRu,
          shortDescription: form.shortDescriptionRu,
          description:      form.descriptionRu,
          results:          form.resultsRu,
          services:         form.servicesRu,
        }),
      })
      if (!res.ok) {
        const d = await res.json() as { error?: string }
        throw new Error(d.error ?? say('Could not translate', 'Не удалось перевести'))
      }
      const data = await res.json() as {
        title?: string; shortDescription?: string; description?: string
        results?: string; services?: string[]
      }
      setForm((prev) => ({
        ...prev,
        ...(data.title            ? { title: data.title, ...(!isEdit ? { slug: slugify(data.title) } : {}) } : {}),
        ...(data.shortDescription ? { shortDescription: data.shortDescription } : {}),
        ...(data.description      ? { description: data.description } : {}),
        ...(data.results          ? { results: data.results } : {}),
        ...(data.services?.length ? { services: data.services } : {}),
      }))
      toast.success(say('The translation is ready', 'Перевод готов'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Could not translate', 'Не удалось перевести'))
    } finally {
      setTranslating(false)
    }
  }

  // Writes the four SEO texts from the project's own fields. They only fill
  // the form; nothing is saved until "Update project".
  const handleGenerateSeo = async () => {
    if (!form.title && !form.titleRu) {
      toast.error(say('Fill in the title first', 'Сначала заполните название проекта'))
      return
    }
    const filled = [form.metaTitle, form.metaTitleRu, form.metaDescription, form.metaDescriptionRu]
      .some((v) => v?.trim())
    if (filled && !window.confirm(say('Replace the search texts that are filled in already?', 'Заменить уже заполненные тексты для поиска?'))) return

    setGeneratingSeo(true)
    try {
      const res = await fetch('/api/seo-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title:              form.title,
          titleRu:            form.titleRu,
          client:             form.client,
          categories:         form.categories,
          services:           form.services,
          servicesRu:         form.servicesRu,
          tags:               form.tags,
          shortDescription:   form.shortDescription,
          shortDescriptionRu: form.shortDescriptionRu,
          description:        form.description,
          descriptionRu:      form.descriptionRu,
        }),
      })
      const data = await res.json() as {
        error?: string
        metaTitle?: string; metaTitleRu?: string
        metaDescription?: string; metaDescriptionRu?: string
      }
      if (!res.ok) throw new Error(data.error ?? say('Could not write the texts', 'Не удалось написать тексты'))
      setForm((prev) => ({
        ...prev,
        metaTitle:         data.metaTitle         ?? prev.metaTitle,
        metaTitleRu:       data.metaTitleRu       ?? prev.metaTitleRu,
        metaDescription:   data.metaDescription   ?? prev.metaDescription,
        metaDescriptionRu: data.metaDescriptionRu ?? prev.metaDescriptionRu,
      }))
      toast.success(say('The search texts are ready: read them and save the project', 'Тексты для поиска готовы: проверьте их и сохраните проект'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Could not write the texts', 'Не удалось написать тексты'))
    } finally {
      setGeneratingSeo(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const url    = isEdit ? `/api/portfolio/${project!.id}` : '/api/portfolio'
      const method = isEdit ? 'PATCH' : 'POST'
      const res    = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.ok) {
        toast.success(isEdit ? say('The project is saved', 'Проект сохранён') : say('The project is created', 'Проект создан'))
        router.push('/admin')
        router.refresh()
      } else {
        const d = await res.json() as { error?: string }
        toast.error(d.error ?? say('Something went wrong', 'Что-то пошло не так'))
      }
    } catch {
      toast.error(say('The site did not answer', 'Нет связи с сайтом'))
    }
    setLoading(false)
  }

  const many = form.images.length + (form.coverImage ? 1 : 0)
  const save = loading ? say('Saving…', 'Сохраняю…') : isEdit ? say('Save', 'Сохранить') : say('Create', 'Создать')

  /** One thing in three languages. */
  const three = ({ key, label, rows, max, hint }: (typeof TEXTS)[number] | (typeof FACTS)[number]) => (
    <div key={key} className="grid gap-x-3 gap-y-4 md:grid-cols-3">
      {IN.map(([suffix, code], i) => {
        const name = `${key}${suffix}` as const
        const required = key === 'title' && suffix !== 'Uz'
        const field = {
          required,
          maxLength: max,
          placeholder: hint[i],
          value: form[name] ?? '',
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(name, e.target.value),
        }
        return (
          <Labelled key={name} label={`${say(label[0], label[1])}${required ? ' *' : ''} · ${code}`}>
            {rows ? <textarea rows={rows} {...field} className={AREA} /> : <input type="text" {...field} className={FIELD} />}
          </Labelled>
        )
      })}
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className={PAGE}>
      <PageTitle
        back={{ href: '/admin/projects', name: say('Projects', 'Проекты') }}
        title={isEdit ? project!.title : say('New project', 'Новый проект')}
        hint={isEdit ? project!.client : undefined}
        action={<>
          <span className="flex gap-1 rounded-adm bg-adm-panel/70 p-[3px]" role="group" aria-label={say('Status', 'Статус')}>
            {(['published', 'draft'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={(form.status ?? 'published') === s} onClick={() => set('status', s)} className={segment((form.status ?? 'published') === s, '!px-3.5')}>
                {s === 'draft' ? say('Draft', 'Черновик') : say('Published', 'Опубликован')}
              </button>
            ))}
          </span>
          <Button type="submit" disabled={loading}>{save}</Button>
        </>}
      />

      <div className="space-y-2">
        <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Panel>
            <PanelHead className="mb-5" title={say('The project', 'О проекте')} />
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Labelled label={say('Client *', 'Клиент *')}>
                  <input required type="text" placeholder={say('Client name', 'Имя клиента')} value={form.client} onChange={(e) => set('client', e.target.value)} className={FIELD} />
                </Labelled>
                <Labelled label={say('Address of the page *', 'Адрес страницы *')}>
                  <input required type="text" placeholder="project-slug" value={form.slug} onChange={(e) => set('slug', e.target.value)} className={FIELD} />
                </Labelled>
              </div>

              <Labelled label={say('Categories *', 'Категории *')} hint={form.categories.length === 0 ? say('Choose at least one', 'Выберите хотя бы одну') : undefined} group>
                <div className="flex flex-wrap gap-1">
                  {CATEGORIES.map((c) => {
                    const on = form.categories.includes(c.value)
                    return (
                      <Chip key={c.value} on={on} onClick={() => set('categories', on ? form.categories.filter((x) => x !== c.value) : [...form.categories, c.value])}>
                        {say(...c.label)}
                      </Chip>
                    )
                  })}
                </div>
              </Labelled>
            </div>
          </Panel>

          <Panel>
            <PanelHead className="mb-5" title={say('On the site', 'На сайте')} />
            <div className="space-y-4">
              <label className="flex min-h-[44px] items-center justify-between gap-4 text-[14px] text-adm-ink">
                {say('Featured on the homepage', 'Показывать на главной')}
                <Switch on={form.featured} onChange={(v) => set('featured', v)} label={say('Featured on the homepage', 'Показывать на главной')} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Labelled label={say('Year *', 'Год *')}>
                    <input required type="number" min={2000} max={2099} value={form.year} onChange={(e) => set('year', parseInt(e.target.value))} className={FIELD} />
                  </Labelled>
                  <span className="mt-2 flex items-center gap-2 text-[12px] text-adm-dim">
                    <Switch on={form.showYear !== false} onChange={(v) => set('showYear', v)} label={say('Show the year on the site', 'Показывать год на сайте')} />
                    {form.showYear !== false ? say('The year is shown', 'Год виден на сайте') : say('The year is hidden', 'Год скрыт')}
                  </span>
                </div>
                <Labelled label={say('Accent colour', 'Цвет проекта')} group>
                  <div className="flex items-center gap-1.5">
                    <input type="color" aria-label={say('Pick a colour', 'Выбрать цвет')} value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} className="h-11 w-11 shrink-0 cursor-pointer rounded-adm-sm border-0 bg-adm-ink/[0.06] p-1.5" />
                    <input type="text" aria-label={say('Colour code', 'Код цвета')} value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} className={cx(FIELD, '!px-2.5 font-mono')} />
                  </div>
                </Labelled>
              </div>
            </div>
          </Panel>
        </div>

        <Panel>
          <PanelHead
            className="mb-5"
            title={say('Texts', 'Тексты')}
            hint={say('Write in Russian; English can be made from it.', 'Пишите по-русски: английский можно перевести автоматически.')}
            action={<Button look="calm" onClick={handleTranslate} disabled={translating}>{translating ? <><Spinner />{say('Translating…', 'Перевожу…')}</> : say('Translate RU to EN', 'Перевести RU → EN')}</Button>}
          />
          <div className="space-y-5">
            {TEXTS.map(three)}
            <div className="grid gap-x-3 gap-y-4 md:grid-cols-3">
              {([['servicesRu', 'RU', 'Разработка бренда\nВизуальная идентика'], ['services', 'EN', 'Brand Strategy\nVisual Identity'], ['servicesUz', 'UZ', 'Brend strategiyasi\nVizual identifikatsiya']] as const).map(([key, code, hint]) => (
                <Labelled key={key} label={`${say('Services, one per line', 'Услуги, по одной в строке')} · ${code}`}>
                  <textarea rows={4} placeholder={hint} value={(form[key] ?? []).join('\n')} onChange={(e) => setStr(key, e.target.value)} className={AREA} />
                </Labelled>
              ))}
            </div>
            <Labelled label={say('Tags, one per line', 'Теги, по одному в строке')}>
              <textarea rows={3} placeholder={'Branding\nLuxury\nHospitality'} value={form.tags.join('\n')} onChange={(e) => setStr('tags', e.target.value)} className={AREA} />
            </Labelled>
          </div>
        </Panel>

        <Fold title={say('Task, timeline, solution and the client’s words', 'Задача, срок, решение и отзыв клиента')} open={hasFacts(project)}>
          <p className="text-[13px] text-adm-dim">
            {say('All of it is optional. An empty field is not shown on the site, and a filled one is shown only in its own language.', 'Всё необязательно. Пустое поле на сайте не показывается, а заполненное видно только на своём языке.')}
          </p>
          {FACTS.map(three)}
        </Fold>

        <Panel>
          <PanelHead className="mb-5" title={say('Pictures', 'Картинки')} />
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <FileUpload label={say('Cover', 'Обложка')} value={form.coverImage} onChange={(url) => set('coverImage', url)} />
            <MultiImageUpload label={say('Gallery', 'Галерея')} values={form.images} onChange={(urls) => set('images', urls)} />
          </div>
        </Panel>

        {/* Per-image alt text: important for Google Image Search. */}
        {many > 0 && (
          <Fold title={say('Captions of the pictures', 'Подписи к картинкам')} count={many}>
            <p className="text-[13px] text-adm-dim">
              {say('What the picture shows, for search and for people who cannot see it. The grey text is what the site says now; type to replace it.', 'Что на картинке: для поиска и для людей, которые её не видят. Серым написано то, что сайт говорит сейчас; напишите своё, чтобы заменить.')}
            </p>
            <div className="space-y-[3px]">
              {[
                ...(form.coverImage ? [{ url: form.coverImage, label: say('Cover', 'Обложка') }] : []),
                ...form.images.map((url, i) => ({ url, label: say(`Gallery ${i + 1}`, `Галерея ${i + 1}`) })),
              ].map(({ url, label }) => (
                <div key={url} className={cx(TILE, 'flex items-start gap-3 p-3')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" loading="lazy" className="h-11 w-[78px] shrink-0 rounded-[10px] bg-adm-ink/[0.06] object-cover" />
                  <div className="grid min-w-0 flex-1 gap-1.5 md:grid-cols-3">
                    {ALT_LANGS.map(({ key, lang, label: language }) => (
                      <input
                        key={key}
                        type="text"
                        maxLength={200}
                        aria-label={`${label}, ${language}`}
                        placeholder={captions[url]?.[lang] || `${language}: ${say('nobody has described it yet', 'пока никто не описал')}`}
                        value={form[key]?.[url] ?? ''}
                        onChange={(e) => setForm((prev) => ({ ...prev, [key]: { ...(prev[key] ?? {}), [url]: e.target.value } }))}
                        className={FIELD}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Fold>
        )}

        <Panel>
          <PanelHead
            className="mb-5"
            title={say('In search results', 'В поиске')}
            hint={say(
              'Empty, the title is made as “Title — Category for Client” and the description is the short one. Google shows about 60 characters of a title and 160 of a description; a title without “MAZE” gets “ | MAZE Studio” added, 14 characters.',
              'Пустые поля сайт заполнит сам: заголовок «Название — Категория для Клиент», описание возьмёт краткое. Google показывает около 60 символов заголовка и 160 описания; к заголовку без «MAZE» добавится « | MAZE Studio», это 14 символов.',
            )}
            action={<Button look="calm" onClick={handleGenerateSeo} disabled={generatingSeo}>{generatingSeo ? <><Spinner />{say('Writing…', 'Пишу…')}</> : say('Write for me', 'Написать тексты')}</Button>}
          />
          <div className="grid gap-x-3 gap-y-4 md:grid-cols-3">
            {([['metaTitleRu', 'RU'], ['metaTitle', 'EN'], ['metaTitleUz', 'UZ']] as const).map(([key, code]) => (
              <SeoField key={key} label={`${say('Title', 'Заголовок')} · ${code}`} max={70} value={form[key] ?? ''} onChange={(v) => set(key, v)} />
            ))}
            {([['metaDescriptionRu', 'RU'], ['metaDescription', 'EN'], ['metaDescriptionUz', 'UZ']] as const).map(([key, code]) => (
              <SeoField key={key} label={`${say('Description', 'Описание')} · ${code}`} max={200} value={form[key] ?? ''} onChange={(v) => set(key, v)} lines={3} />
            ))}
          </div>
        </Panel>

        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={loading}>{save}</Button>
          <Button look="quiet" onClick={() => router.back()}>{say('Cancel', 'Отмена')}</Button>
        </div>
      </div>
    </form>
  )
}

const Spinner = () => <span aria-hidden className="h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" />

function SeoField({ label, max, value, onChange, lines }: { label: string; max: number; value: string; onChange: (v: string) => void; /** More than one line. */ lines?: number }) {
  const len  = value.length
  const tone = len > Math.floor(max * 0.95) ? 'text-adm-yellow-ink' : 'text-adm-dim'
  const field = { maxLength: max, value, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) }
  return (
    <Labelled label={label} hint={<span className={cx('block text-right tabular-nums', tone)}>{len}/{max}</span>}>
      {lines ? <textarea rows={lines} {...field} className={AREA} /> : <input type="text" {...field} className={FIELD} />}
    </Labelled>
  )
}
