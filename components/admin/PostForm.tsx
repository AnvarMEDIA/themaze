'use client'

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

interface Props {
  post?: Post
}

export function PostForm({ post }: Props) {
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
        throw new Error(d.error ?? 'Save failed')
      }
      toast.success(isEdit ? 'Post updated!' : 'Post created!')
      router.push('/admin/insights')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setLoading(false)
    }
  }

  const input    = 'w-full bg-transparent border border-maze-border rounded-lg px-4 py-3 text-sm text-maze-cream placeholder:text-maze-muted focus:outline-none focus:border-maze-lime transition-colors'
  const textarea = input + ' resize-y font-mono leading-relaxed'
  const lbl      = 'label-sm text-maze-muted block mb-2'

  const languages = postLocales(form)
  /** The switch only fills in the form: until it is saved, the site keeps the old status. */
  const statusUnsaved = form.status !== (post?.status ?? 'draft')

  return (
    <form onSubmit={submit} className="space-y-8 max-w-4xl">
      <section className="space-y-4">
        <h2 className="label-sm text-maze-muted border-b border-maze-border pb-2">Basics</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Title (EN)</label>
            <input
              placeholder="Why we rebrand"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              className={input}
            />
          </div>
          <div>
            <label className={lbl}>Slug *</label>
            <input
              required
              placeholder="why-we-rebrand"
              value={form.slug}
              onChange={(e) => set('slug', e.target.value)}
              className={input}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Title (RU)</label>
            <input
              placeholder="Почему мы делаем ребрендинг"
              value={form.titleRu}
              onChange={(e) => set('titleRu', e.target.value)}
              className={input}
            />
          </div>
          <div>
            <label className={lbl}>Title (UZ)</label>
            <input
              placeholder="Nega biz rebrending qilamiz"
              value={form.titleUz ?? ''}
              onChange={(e) => set('titleUz', e.target.value)}
              className={input}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={lbl}>Author</label>
            <input
              value={form.author}
              onChange={(e) => set('author', e.target.value)}
              className={input}
            />
          </div>
          <div>
            <label className={lbl}>Published at</label>
            <input
              type="datetime-local"
              value={form.publishedAt.slice(0, 16)}
              onChange={(e) => set('publishedAt', new Date(e.target.value).toISOString())}
              className={input}
            />
          </div>
          <div>
            <label className={lbl}>Status</label>
            <div className="inline-flex rounded-full border border-maze-border p-0.5 w-full">
              {(['draft', 'published'] as const).map((s) => {
                const active = form.status === s
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => set('status', s)}
                    className={`flex-1 px-3 py-2 rounded-full label-sm transition-colors ${
                      active
                        ? s === 'draft'
                          ? 'bg-yellow-400/15 text-yellow-300'
                          : 'bg-maze-lime/15 text-maze-lime'
                        : 'text-maze-muted hover:text-maze-cream'
                    }`}
                  >
                    {s === 'draft' ? 'Draft' : 'Published'}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {statusUnsaved && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-yellow-400/40 bg-yellow-400/10 px-4 py-3">
            <p className="text-sm text-yellow-200">
              {form.status === 'published'
                ? 'Not on the site yet. Save to publish it.'
                : 'Still on the site. Save to take it off.'}
            </p>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-full bg-[#C8FF47] text-sm font-bold text-[#0A0A0A] hover:bg-[#F0EEE6] transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-60"
            >
              {loading ? 'Saving…' : form.status === 'published' ? 'Publish now' : 'Take off the site'}
            </button>
          </div>
        )}

        <div>
          <label className={lbl}>Tags (comma-separated)</label>
          <input
            placeholder="branding, strategy, typography"
            value={form.tags.join(', ')}
            onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
            className={input}
          />
          <p className="text-[11px] text-maze-muted mt-2">
            Not shown on the page: they pick the related cases and articles.
          </p>
        </div>

        <fieldset>
          <legend className={lbl}>Services under the article (up to 3 are shown)</legend>
          <div className="flex flex-wrap gap-2">
            {SERVICE_SLUGS.map((s) => {
              const on = form.services?.includes(s) ?? false
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set('services', on ? form.services?.filter((x) => x !== s) : [...(form.services ?? []), s].slice(-5))}
                  className={`px-3 py-1.5 rounded-full border label-sm transition-[color,border-color,background-color,transform] duration-150 ease-out active:scale-[0.97] ${
                    on
                      ? 'border-maze-lime text-maze-lime bg-maze-lime/10'
                      : 'border-maze-border text-maze-muted hover:text-maze-cream'
                  }`}
                >
                  {s}
                </button>
              )
            })}
          </div>
        </fieldset>
      </section>

      <section className="space-y-4">
        <h2 className="label-sm text-maze-muted border-b border-maze-border pb-2">In short</h2>
        <p className="text-[11px] text-maze-muted">
          What the article is about, in one or two sentences: under its title, in the list and in search results. The answer itself, 40–60 words, opens the text below.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <label className={lbl}>Excerpt (EN)</label>
            <textarea
              rows={3}
              placeholder="One or two sentences."
              value={form.excerpt}
              onChange={(e) => set('excerpt', e.target.value)}
              className={input + ' resize-none'}
            />
          </div>
          <div>
            <label className={lbl}>Excerpt (RU)</label>
            <textarea
              rows={3}
              value={form.excerptRu}
              onChange={(e) => set('excerptRu', e.target.value)}
              className={input + ' resize-none'}
            />
          </div>
          <div>
            <label className={lbl}>Excerpt (UZ)</label>
            <textarea
              rows={3}
              value={form.excerptUz ?? ''}
              onChange={(e) => set('excerptUz', e.target.value)}
              className={input + ' resize-none'}
            />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="label-sm text-maze-muted border-b border-maze-border pb-2">Body (Markdown)</h2>
        <div className="grid grid-cols-1 gap-4">
          {/* Open where there is a text already; a new article starts in English. */}
          <details open={!!post?.body || !post}>
            <summary className="label-sm text-maze-muted cursor-pointer mb-2">English body</summary>
            <ImageInsertButton onInsert={(url) => insertImage('body', bodyRef, url)} />
            <textarea
              ref={bodyRef}
              rows={18}
              placeholder={"# Heading\n\nWrite in **markdown**. Use ![alt](url) for images."}
              value={form.body}
              onChange={(e) => set('body', e.target.value)}
              className={textarea}
            />
          </details>
          <details open={!!post?.bodyRu}>
            <summary className="label-sm text-maze-muted cursor-pointer mb-2">Russian body</summary>
            <ImageInsertButton onInsert={(url) => insertImage('bodyRu', bodyRuRef, url)} />
            <textarea
              ref={bodyRuRef}
              rows={18}
              placeholder={"# Заголовок\n\nПиши на **markdown**…"}
              value={form.bodyRu}
              onChange={(e) => set('bodyRu', e.target.value)}
              className={textarea}
            />
          </details>
          <details open={!post?.bodyRu && !!post?.bodyUz}>
            <summary className="label-sm text-maze-muted cursor-pointer mb-2">Uzbek body</summary>
            <ImageInsertButton onInsert={(url) => insertImage('bodyUz', bodyUzRef, url)} />
            <textarea
              ref={bodyUzRef}
              rows={18}
              placeholder={"# Sarlavha\n\n**markdown** formatida yozing…"}
              value={form.bodyUz ?? ''}
              onChange={(e) => set('bodyUz', e.target.value)}
              className={textarea}
            />
          </details>
        </div>
        <p className="text-[11px] text-maze-muted">
          Supported: headings, paragraphs, **bold**, *italic*, [links](url), ![images](url), lists, tables, blockquotes, `code`, --- horizontal rules.
          The contents are made from the ## headings, when there are three or more. Links to this site: [text](/services/logo), without a language.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="label-sm text-maze-muted border-b border-maze-border pb-2">Cover image</h2>
        <FileUpload
          label="Cover image"
          value={form.coverImage}
          onChange={(url) => set('coverImage', url)}
        />
      </section>

      <p className="text-sm text-maze-muted">
        {languages.length
          ? `Has a title and a text in ${languages.join(', ').toUpperCase()}: the page exists only there.`
          : 'Needs a title and a text in at least one language to be published.'}
      </p>

      <div className="flex gap-4 pt-4 border-t border-maze-border">
        <button
          type="submit"
          disabled={loading}
          className="px-8 py-3.5 bg-[#C8FF47] text-[#0A0A0A] font-bold rounded-full label-sm hover:bg-[#F0EEE6] transition-colors disabled:opacity-60"
        >
          {loading ? 'Saving…' : isEdit ? 'Update post' : 'Create post'}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-8 py-3.5 border border-maze-border text-maze-muted rounded-full label-sm hover:border-maze-cream hover:text-maze-cream transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
