'use client'

import { useMemo, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { useAdminLang } from '@/components/admin/lang'
import { AREA, Bar, Button, Icon, IconButton, IconTile, Panel, Tag, TILE, TILES, button, cx } from '@/components/admin/ui'
import { AI_BOTS } from '@/lib/aiBots'
import { word } from '@/lib/admin/lang'
import { tone } from '@/lib/admin/theme'
import { resolveTitle } from '@/lib/seo'
import type { CheckResult } from '@/lib/seoCheck'
import { count, roomFor, WHY, type BotsProposal, type FaqProposal, type Proposal, type TextProposal } from '@/lib/seoImprove'
import { SEO_PAGES } from '@/lib/seoPages'
import { ANSWER_GOOD, ANSWER_MAX, DESCRIPTION_GOOD, QUESTION_MAX, TITLE_GOOD } from '@/lib/seoSettings'
import { ABOVE, GROWS, Length, localePath } from './parts'
import { useImprove } from './useImprove'

/** The way from "find it" to "done" on one button, and nothing on the site until the second one. */
export function Improve({ result, step, check, onStop }: {
  result: CheckResult | null
  /** The check of the site, while it runs: its progress is shown here. */
  step: { done: number; of: number } | null
  check: () => Promise<CheckResult | null>
  onStop: () => void
}) {
  const { say, lang, locale } = useAdminLang()
  const it = useImprove(check)
  const chosen = it.list.filter((p) => p.on).length
  const groups = useMemo(() => {
    const by = new Map<string, Proposal[]>()
    // '*' is no page's address; '' is the front page's.
    for (const p of it.list) { const at = p.kind === 'bots' ? '*' : p.target.path; by.set(at, [...(by.get(at) ?? []), p]) }
    return [...by]
  }, [it.list])

  const working = step !== null || it.busy === 'check' || it.busy === 'write'
  const places = (n: number) => word(lang, n, ['proposal', 'proposals'], ['предложение', 'предложения', 'предложений'])
  const pages = (n: number) => word(lang, n, ['page', 'pages'], ['страницы', 'страниц', 'страниц'])

  const apply = async () => {
    const n = await it.apply()
    if (n) toast.success(say(`On the site now: ${n}`, `Уже на сайте: ${n}`), ABOVE)
  }
  const undo = async () => { if (await it.undo()) toast.success(say('Everything is as it was', 'Всё как было'), ABOVE) }

  const [title, hint] = it.list.length
    ? [say(`${it.list.length} ${places(it.list.length)}`, `${it.list.length} ${places(it.list.length)}`), say('Read them, correct what you like, untick what you don’t. The site stays as it is until you press “Apply”.', 'Прочитайте, поправьте, снимите галочку с лишнего. Пока вы не нажмёте «Применить», сайт остаётся прежним.')]
    : it.ran && !working && !it.problem
      ? [say('Nothing left to improve', 'Улучшать больше нечего'), say('Titles, descriptions and answers are in order. What is left for a person is below.', 'Заголовки, описания и ответы в порядке. Что остаётся сделать человеку, видно ниже.')]
      : [say('Improve SEO', 'Улучшить SEO'), say('Checks the whole site, finds weak titles, descriptions and pages without answers, and writes better ones in three languages. Nothing on the site changes until you press “Apply”.', 'Проверит весь сайт, найдёт слабые заголовки, описания и страницы без ответов и напишет новые на трёх языках. Сайт не изменится, пока вы не нажмёте «Применить».')]

  return (
    <section aria-label={say('Improve SEO', 'Улучшить SEO')} className="mb-2 space-y-2">
      <Panel glow as="div" className="!p-5 sm:!p-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-5">
          <div className="flex min-w-0 flex-1 basis-[300px] items-start gap-4">
            <IconTile name="magic-wand" size={48} className="shadow-adm max-sm:hidden" />
            <div className="min-w-0">
              <h2 className="text-[26px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{title}</h2>
              <p className="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-adm-soft">{hint}</p>
            </div>
          </div>
          {working
            ? <Button look="pill" onClick={() => { onStop(); it.stop() }} className="max-sm:w-full">{say('Stop', 'Остановить')}</Button>
            : <Button look={it.list.length ? 'pill' : 'main'} onClick={it.start} disabled={it.busy !== null} className={cx('max-sm:w-full', !it.list.length && '!h-14 !px-7 !text-[16px]')}>
                <Icon name="magic-wand" size={it.list.length ? 16 : 20} />
                {it.list.length ? say('Check and write again', 'Проверить и написать заново') : it.ran ? say('Check again', 'Ещё раз') : say('Improve SEO', 'Улучшить SEO')}
              </Button>}
        </div>

        {working && (
          <div className="mt-5">
            <div role="status" className="mb-2.5 flex items-baseline justify-between gap-4 text-[14px] text-adm-ink">
              <span>{it.writing ? say('Writing the texts', 'Пишу тексты') : step?.of && step.done >= step.of ? say('Following the links', 'Проверяю ссылки') : say('Reading the pages', 'Читаю страницы')}</span>
              <span className="tabular-nums text-adm-dim">{of(it.writing ?? step, say)}</span>
            </div>
            <Bar part={part(it.writing ?? step)} color={tone('red')} />
          </div>
        )}

        {it.problem && <p role="alert" className="mt-4 text-[13px] leading-relaxed text-adm-yellow-ink">{it.problem}</p>}

        {!working && (it.undoable || it.left > 0) && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {it.left > 0 && result && <Button look="calm" onClick={() => it.more(result)} disabled={it.busy !== null}>{say(`Write for ${it.left} more ${pages(it.left)}`, `Написать ещё для ${it.left} ${pages(it.left)}`)}</Button>}
            {it.undoable && (
              <Button look="calm" onClick={undo} disabled={it.busy !== null}>
                <Icon name="arrow-u-up-left" size={15} />
                {it.busy === 'undo' ? say('Putting back…', 'Возвращаю…') : say(`Undo what was applied ${when(it.undoable.at, locale)} (${count(it.undoable)})`, `Вернуть как было до ${when(it.undoable.at, locale)} (${count(it.undoable)})`)}
              </Button>
            )}
          </div>
        )}

        <p className="mt-4 text-[12px] leading-relaxed text-adm-dim">{say('The texts are written by Claude from what each page says: one paid request per page, at most 25 pages at a time.', 'Тексты пишет Claude по содержанию страниц: один платный запрос на страницу, не больше 25 страниц за раз.')}</p>
      </Panel>

      {groups.map(([path, list]) => <Group key={path} path={path} list={list} edit={it.edit} disabled={it.busy === 'apply'} />)}

      {it.list.length > 0 && !working && (
        <div role="region" aria-label={say('Apply the proposals', 'Применить предложения')} className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-adm-lg bg-adm-pill p-2 shadow-adm-lg">
          <span className="px-3 text-[13px] tabular-nums text-adm-soft max-sm:w-full max-sm:pt-1 max-sm:text-center">{say(`${chosen} of ${it.list.length} ticked`, `Отмечено ${chosen} из ${it.list.length}`)}</span>
          {chosen > 0
            ? <Button look="quiet" onClick={() => it.tick(() => false)} disabled={it.busy !== null}>{say('Untick all', 'Снять все')}</Button>
            : <Button look="quiet" onClick={it.clear} disabled={it.busy !== null}>{say('Throw away', 'Убрать список')}</Button>}
          <Button onClick={apply} disabled={!chosen || it.busy !== null}>{it.busy === 'apply' ? say('Applying…', 'Применяю…') : say('Apply', 'Применить')}</Button>
        </div>
      )}
    </section>
  )
}

type Step = { done: number; of: number } | null
type Say = ReturnType<typeof useAdminLang>['say']
const of = (s: Step, say: Say) => (s?.of ? say(`${s.done} of ${s.of}`, `${s.done} из ${s.of}`) : '')
const part = (s: Step) => (s?.of ? s.done / s.of : 0)
const when = (at: string, locale: string) => new Date(at).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

type Edit = (id: string, change: (p: Proposal) => Proposal) => void

/** Everything proposed for one page. */
function Group({ path, list, edit, disabled }: { path: string; list: Proposal[]; edit: Edit; disabled: boolean }) {
  const { say } = useAdminLang()
  const first = list[0]
  const name = first.kind === 'bots' ? say('Assistants', 'Нейросети') : first.target.name ?? say(...(SEO_PAGES.find((p) => p.path === path)?.name ?? [path, path]))
  return (
    <Panel flush className="p-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 pb-3 pt-3 sm:px-4">
        <h3 className="text-[17px] leading-snug text-adm-ink">{name}</h3>
        {first.kind !== 'bots' && <span className="text-[12px] text-adm-dim">{first.target.project ? say('Case', 'Кейс') : say('Page', 'Страница')}</span>}
      </div>
      <ul className={TILES}>
        {list.map((p) => (
          <li key={p.id} className={cx(TILE, 'p-3 sm:p-4')}>
            {p.kind === 'text' ? <TextRow p={p} name={name} edit={edit} disabled={disabled} /> : p.kind === 'faq' ? <FaqRow p={p} name={name} edit={edit} disabled={disabled} /> : <BotsRow p={p} edit={edit} disabled={disabled} />}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** The tick, and what it applies to. The whole line is pressed. */
function Head({ p, label, edit, disabled, children }: { p: Proposal; /** Said whole by a screen reader: every line is called the same. */ label: string; edit: Edit; disabled: boolean; children: ReactNode }) {
  return (
    <label className="-m-1 flex min-h-[44px] cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-1.5 p-1 text-[14px] font-medium text-adm-ink">
      <input type="checkbox" checked={p.on} disabled={disabled} aria-label={label} onChange={(e) => edit(p.id, (x) => ({ ...x, on: e.target.checked }))} className="mr-1 h-5 w-5 shrink-0 cursor-pointer accent-adm-red" />
      {children}
    </label>
  )
}

const Doubt = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-adm-yellow-ink"><Icon name="warning" size={15} className="mt-px" />{children}</p>
)

function TextRow({ p, name, edit, disabled }: { p: TextProposal; name: string; edit: Edit; disabled: boolean }) {
  const { say } = useAdminLang()
  const { lang, field, why, now } = p.spot
  const what = field === 'title' ? say('Title', 'Заголовок') : say('Description', 'Описание')
  const n = field === 'title' ? resolveTitle(p.next).full.length : p.next.trim().length
  return (
    <>
      <Head p={p} label={`${what}, ${lang.toUpperCase()}, ${name}`} edit={edit} disabled={disabled}>{what}<Tag>{lang.toUpperCase()}</Tag><Tag color={tone('yellow')}>{say(...WHY[why])}</Tag></Head>
      <div className="mt-2 grid gap-x-5 gap-y-3 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="mb-1.5 text-[12px] text-adm-dim">{say('Now', 'Сейчас')}{now && ` · ${say(`${now.length} characters`, `${now.length} зн.`)}`}</p>
          <p lang={lang} className="break-words text-[14px] leading-relaxed text-adm-soft">{now || say('Nothing', 'Ничего нет')}</p>
        </div>
        <label className="block min-w-0">
          <span className="mb-1.5 block text-[12px] text-adm-dim">{say('Will be', 'Станет')}</span>
          <textarea
            value={p.next}
            onChange={(e) => edit(p.id, (x) => ({ ...x, next: e.target.value.replace(/\n/g, ' ') }) as Proposal)}
            disabled={disabled} rows={field === 'title' ? 1 : 3} maxLength={roomFor(p)} lang={lang}
            className={cx(AREA, GROWS, field === 'title' ? 'min-h-[44px]' : 'min-h-[72px]')}
          />
          <span className="mt-1.5 block text-[12px] leading-snug text-adm-dim">
            <Length n={n} good={field === 'title' ? TITLE_GOOD : DESCRIPTION_GOOD} long={['the end may be cut off', 'конец может не поместиться']} short={['there is room to say more', 'есть место сказать больше']} />
          </span>
        </label>
      </div>
      {p.doubt && <Doubt>{say(...p.doubt)}</Doubt>}
    </>
  )
}

function FaqRow({ p, name, edit, disabled }: { p: FaqProposal; name: string; edit: Edit; disabled: boolean }) {
  const { say, lang: admin } = useAdminLang()
  const langs = (['ru', 'uz', 'en'] as const).filter((l) => p.lists[l]?.length)
  const put = (l: (typeof langs)[number], next: { q: string; a: string }[]) => edit(p.id, (x) => ({ ...x, lists: { ...(x as FaqProposal).lists, [l]: next } }) as Proposal)
  const what = say('Questions and answers', 'Вопросы и ответы')
  return (
    <>
      <Head p={p} label={`${what}, ${name}`} edit={edit} disabled={disabled}>{what}{langs.map((l) => <Tag key={l}>{l.toUpperCase()}</Tag>)}</Head>
      <p className="mt-1 max-w-[80ch] text-[13px] leading-relaxed text-adm-soft">{say('The page has none, and assistants quote exactly these. Read them and check the facts, then tick.', 'На странице их нет, а нейросети цитируют именно такие ответы. Прочитайте, проверьте факты и тогда отметьте.')}</p>
      {p.doubt && <Doubt>{say(...p.doubt)}</Doubt>}
      <div className="mt-3 space-y-1.5">
        {langs.map((l) => {
          const list = p.lists[l]!
          return (
            <details key={l} className="group rounded-adm-sm bg-adm-ink/[0.04]">
              <summary className="flex min-h-[44px] cursor-pointer select-none list-none items-center gap-3 px-3.5 text-[13px] text-adm-ink [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{({ ru: say('Russian', 'На русском'), uz: say('Uzbek', 'На узбекском'), en: say('English', 'На английском') })[l]}</span>
                <span className="tabular-nums text-adm-dim">{list.length} {word(admin, list.length, ['question', 'questions'], ['вопрос', 'вопроса', 'вопросов'])}</span>
                <Icon name="caret-down" size={12} className="text-adm-dim transition-transform duration-150 ease-out group-open:rotate-180" />
              </summary>
              <ol className="space-y-5 p-3.5 pt-1">
                {list.map((x, i) => (
                  <li key={i}>
                    <div className="flex items-center gap-1">
                      <textarea value={x.q} disabled={disabled} maxLength={QUESTION_MAX} rows={2} lang={l} aria-label={say(`Question ${i + 1}`, `Вопрос ${i + 1}`)} onChange={(e) => put(l, list.map((y, n) => (n === i ? { ...y, q: e.target.value.replace(/\s*\n\s*/g, ' ') } : y)))} className={cx(AREA, GROWS, 'min-h-[44px] font-medium')} />
                      <IconButton icon="trash" label={say('Remove the question', 'Убрать вопрос')} disabled={disabled} onClick={() => put(l, list.filter((_, n) => n !== i))} />
                    </div>
                    <textarea value={x.a} disabled={disabled} maxLength={ANSWER_MAX} rows={4} lang={l} aria-label={say(`Answer ${i + 1}`, `Ответ ${i + 1}`)} onChange={(e) => put(l, list.map((y, n) => (n === i ? { ...y, a: e.target.value } : y)))} className={cx(AREA, GROWS, 'mt-1.5 min-h-[72px]')} />
                    <p className="mt-1.5 text-[12px] text-adm-dim"><Length n={x.a.trim().length} good={ANSWER_GOOD} long={['too long to be quoted whole', 'целиком не процитируют']} short={['add a detail or two', 'добавьте подробность']} /></p>
                  </li>
                ))}
              </ol>
            </details>
          )
        })}
      </div>
    </>
  )
}

function BotsRow({ p, edit, disabled }: { p: BotsProposal; edit: Edit; disabled: boolean }) {
  const { say } = useAdminLang()
  const what = say('Let the assistants in', 'Впустить нейросети на сайт')
  return (
    <>
      <Head p={p} label={what} edit={edit} disabled={disabled}>{what}</Head>
      <p className="mt-1 max-w-[80ch] text-[13px] leading-relaxed text-adm-soft">{say('They are turned away by a switch in the section “AI”, and a site they cannot read is not in their answers:', 'Они закрыты переключателем в разделе «ИИ», а сайт, который нельзя прочитать, в ответы не попадает:')} {p.bots.map((id) => { const b = AI_BOTS.find((x) => x.id === id); return b ? `${b.company} (${id})` : id }).join(', ')}.</p>
    </>
  )
}

/** What no button does: assistants make their lists of agencies from other people's lists. */
export function Outside() {
  const { say } = useAdminLang()
  return (
    <Panel className="mt-2">
      <h2 className="text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink">{say('To be in the lists of ChatGPT', 'Чтобы попасть в списки ChatGPT')}</h2>
      <p className="mt-1.5 max-w-[90ch] text-[13px] leading-relaxed text-adm-soft">{say('Asked for “the best branding agencies in Tashkent”, assistants take most names from catalogues and ratings, not from the agencies’ own sites. No button does this: an application is sent by a person. These are worth starting with.', 'На вопрос «лучшие брендинговые агентства Ташкента» нейросети берут названия в основном из каталогов и рейтингов, а не с сайтов самих агентств. Кнопкой это не сделать: заявку подаёт человек. Начать стоит с этих.')}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {([
          [say('Register of the Marketing Association', 'Реестр Маркетинговой ассоциации'), 'https://marketing.uz/apply/'],
          ['Pick an Agency', 'https://www.pickanagency.com/add-agency'],
          ['marketingagencies.uz', 'https://marketingagencies.uz/'],
          ['bestuzagency.uz', 'https://bestuzagency.uz/'],
        ] as const).map(([name, href]) => <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={button('calm')}>{name}<Icon name="arrow-up-right" size={13} /></a>)}
      </div>
    </Panel>
  )
}
