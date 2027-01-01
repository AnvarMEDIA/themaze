'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { useAdminLang } from '@/components/admin/lang'
import { ABOVE, LangPicker, Length, PageList, localePath, useAsked, useSeo, useUnsaved, GROWS, SaveBar } from '@/components/admin/seo/parts'
import { AREA, Blank, Button, Empty, FIELD, Icon, IconButton, Labelled, PAGE, PageTitle, Panel, PanelHead, TILE, cx } from '@/components/admin/ui'
import { word } from '@/lib/admin/lang'
import { SITE_LOCALES, type SiteLocale } from '@/lib/locale'
import { SEO_PAGES } from '@/lib/seoPages'
import { ANSWER_GOOD, ANSWER_MAX, EXTRA_FAQ_PAGES, QUESTIONS_MAX, QUESTION_MAX, type Question } from '@/lib/seoSettings'

type Lists = Record<string, Partial<Record<SiteLocale, Question[]>>>

const PAGES = SEO_PAGES.filter((p) => p.path === 'services' || p.group === 'services' || (EXTRA_FAQ_PAGES as readonly string[]).includes(p.path))
  .map((p) => (p.path === 'services' ? { ...p, group: 'services' as const } : p))
  .sort((a, b) => Number(b.group === 'services') - Number(a.group === 'services'))

const same = (a: Question[], b: Question[]) => JSON.stringify(a) === JSON.stringify(b)
const tidy = (list: Question[]) => list.map(({ q, a }) => ({ q: q.trim(), a: a.trim() })).filter((x) => x.q || x.a)

/**
 * Questions and answers on the pages: people open them, search engines make
 * short answers out of them, assistants quote them. Each list replaces the
 * page's own; the same as the site's own is not stored.
 */
export default function SeoAnswersPage() {
  const { say, lang: admin } = useAdminLang()
  const { data, error, saving, save } = useSeo()
  const [chosen, setChosen] = useState('services')
  const [reading, setReading] = useState(false)
  const [lang, setLang] = useState<SiteLocale>('ru')
  const [draft, setDraft] = useState<Lists>({})
  useAsked(PAGES.map((p) => p.path), (p) => { setChosen(p); setReading(true) }, setLang)

  const own = (path: string, l: SiteLocale) => data?.own.faq[path]?.[l] ?? []
  const now = (path: string, l: SiteLocale) => data?.seo.faq[path]?.[l] ?? own(path, l)
  const at = (path: string, l: SiteLocale) => draft[path]?.[l] ?? now(path, l)
  const changed = PAGES.flatMap(({ path }) => SITE_LOCALES.filter((l) => draft[path]?.[l] && !same(tidy(draft[path]![l]!), now(path, l))).map((l) => [path, l] as const))
  const dirty = changed.length > 0
  useUnsaved(dirty)

  const list = at(chosen, lang)
  const put = (next: Question[]) => setDraft((d) => ({ ...d, [chosen]: { ...d[chosen], [lang]: next } }))
  const edit = (i: number, patch: Partial<Question>) => put(list.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  const move = (i: number, by: -1 | 1) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; put(next) }

  const store = async () => {
    const half = changed.find(([path, l]) => tidy(at(path, l)).some((x) => !x.q || !x.a))
    if (half) {
      setChosen(half[0]); setLang(half[1]); setReading(true)
      toast.error(say('A question has no answer, or an answer has no question', 'Есть вопрос без ответа или ответ без вопроса'), ABOVE)
      return
    }
    const faq: Record<string, Partial<Record<SiteLocale, Question[] | null>>> = {}
    for (const [path, l] of changed) {
      const next = tidy(at(path, l))
      faq[path] = { ...faq[path], [l]: same(next, own(path, l)) ? null : next }
    }
    if (await save({ faq }, say('Saved: the answers on the site are new', 'Сохранено: ответы на сайте обновились'))) setDraft({})
  }

  if (error) return error
  const page = PAGES.find((p) => p.path === chosen)!
  const counts = Object.fromEntries(SITE_LOCALES.map((l) => [l, tidy(at(chosen, l)).length])) as Record<SiteLocale, number>
  const uneven = new Set(Object.values(counts)).size > 1

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Questions and answers', 'Вопросы и ответы')}
        hint={say('Short answers in Google and Alice and the replies of assistants are made of these', 'Из них собирают быстрые ответы Google и Алиса, их же цитируют нейросети')}
      />
      {!data ? <div className="grid gap-2 lg:grid-cols-[340px_minmax(0,1fr)]"><Blank className="h-[520px]" /><Blank className="h-[520px]" /></div> : (
        <div className="grid items-start gap-2 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Panel as="div" flush className={cx('p-1 lg:sticky lg:top-[72px]', reading && 'max-lg:hidden')}>
            <PageList
              pages={PAGES}
              chosen={chosen}
              onChoose={(p) => { setChosen(p); setReading(true); window.scrollTo({ top: 0 }) }}
              note={(path) => (changed.some(([p]) => p === path) ? <span className="text-adm-yellow-ink">{say('not saved', 'не сохранено')}</span> : tidy(at(path, lang)).length || '–')}
            />
          </Panel>

          <div className={cx('min-w-0 space-y-2', !reading && 'max-lg:hidden')}>
            <Panel flush className="p-1">
              <div className="p-3 pb-4 sm:p-4">
                <Button look="calm" onClick={() => setReading(false)} className="mb-4 lg:hidden"><Icon name="caret-left" size={14} />{say('All pages', 'Все страницы')}</Button>
                <PanelHead
                  title={say(...page.name)}
                  hint={<a href={localePath(lang, chosen)} target="_blank" rel="noopener" className="inline-flex items-center gap-1 break-all underline decoration-adm-ink/25 underline-offset-4 transition-colors duration-150 hover:text-adm-ink">{localePath(lang, chosen)}<Icon name="arrow-up-right" size={11} /></a>}
                  action={<LangPicker value={lang} onChange={setLang} counts={counts} />}
                />
                {uneven && <p className="mt-3 text-[12px] leading-snug text-adm-yellow-ink">{say('The languages have different numbers of questions: one of them may be missing a translation.', 'В языках разное число вопросов: возможно, где-то не хватает перевода.')}</p>}
              </div>

              {list.length === 0 && (
                <Empty
                  title={say('No questions on this page', 'На этой странице вопросов нет')}
                  hint={say('The block appears on the site with the first question. Start with what clients ask most often.', 'Блок появится на сайте с первым вопросом. Начните с того, что клиенты спрашивают чаще всего.')}
                />
              )}
              <ol className="space-y-[3px]">
                {list.map((x, i) => (
                  <li key={i} className={cx(TILE, 'p-3 sm:p-4')}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="pl-1 text-[12px] tabular-nums text-adm-dim">{say(`Question ${i + 1}`, `Вопрос ${i + 1}`)}</span>
                      <span className="flex">
                        <IconButton icon="arrow-up" label={say('Higher', 'Выше')} disabled={i === 0} onClick={() => move(i, -1)} />
                        <IconButton icon="arrow-down" label={say('Lower', 'Ниже')} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                        <IconButton icon="trash" label={say('Remove the question', 'Убрать вопрос')} onClick={() => put(list.filter((_, n) => n !== i))} />
                      </span>
                    </div>
                    <input value={x.q} onChange={(e) => edit(i, { q: e.target.value })} maxLength={QUESTION_MAX} lang={lang} aria-label={say(`Question ${i + 1}`, `Вопрос ${i + 1}`)} placeholder={say('As a client would ask it', 'Как спросил бы клиент')} className={FIELD} />
                    <div className="mt-2">
                      <Labelled label={say('Answer', 'Ответ')} hint={x.a.trim() && <Length n={x.a.trim().length} good={ANSWER_GOOD} long={['too long to be quoted whole', 'целиком не процитируют']} short={['add a detail or two', 'добавьте подробность']} />}>
                        <textarea value={x.a} onChange={(e) => edit(i, { a: e.target.value })} maxLength={ANSWER_MAX} rows={4} lang={lang} placeholder={say('The answer itself first, the details after it', 'Сначала сам ответ, потом подробности')} className={cx(AREA, GROWS, 'min-h-[96px]')} />
                      </Labelled>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <Button look="calm" disabled={list.length >= QUESTIONS_MAX} onClick={() => put([...list, { q: '', a: '' }])}><Icon name="plus" size={14} />{say('Add a question', 'Добавить вопрос')}</Button>
                {!same(tidy(list), own(chosen, lang)) && own(chosen, lang).length > 0 && (
                  <Button look="quiet" onClick={() => put(own(chosen, lang))}><Icon name="arrow-u-up-left" size={15} />{say(`Bring back the site’s ${own(chosen, lang).length}`, `Вернуть ${own(chosen, lang).length} ${word(admin, own(chosen, lang).length, ['', ''], ['вопрос', 'вопроса', 'вопросов'])} сайта`)}</Button>
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHead title={say('What gets quoted', 'Что цитируют')} className="mb-3" />
              <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed text-adm-soft">
                <li>{say('The answer is in the first sentence, without “it depends” and a preface.', 'Ответ в первом же предложении, без вступлений и «всё зависит».')}</li>
                <li>{say('It makes sense by itself: the service, the city and the studio are named in it.', 'Он понятен сам по себе: в нём названы услуга, город и студия.')}</li>
                <li>{say('Only what is true: an assistant repeats it word for word.', 'Только правда: нейросеть повторит это слово в слово.')}</li>
                {page.group === 'services' && <li>{say('The question about the price is added first by itself, once the site has prices.', 'Вопрос о цене встанет первым сам, когда на сайте появятся цены.')}</li>}
              </ul>
            </Panel>
          </div>
        </div>
      )}
      <SaveBar shown={dirty} saving={saving} onSave={store} onUndo={() => setDraft({})} />
    </div>
  )
}
