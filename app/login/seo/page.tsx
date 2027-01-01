'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { NotifyIndexingButton } from '@/components/admin/NotifyIndexingButton'
import { Gauge } from '@/components/admin/charts'
import { useAdminLang } from '@/components/admin/lang'
import { keepCheck, lastCheck, scan } from '@/components/admin/seo/scan'
import { Bar, Button, Empty, Figure, HEAD, Icon, Insight, PAGE, PRESS, PageTitle, Panel, PanelHead, TILE, TILES, button, cx } from '@/components/admin/ui'
import { word } from '@/lib/admin/lang'
import { tone } from '@/lib/admin/theme'
import { SITE_URL } from '@/lib/seo'
import { cleanPages, judge, PARTS, type CheckResult, type Part, type Verdict } from '@/lib/seoCheck'
import { isSeoPage } from '@/lib/seoPages'

/**
 * The whole site, opened page by page as a search robot would, and what is
 * wrong with it (lib/seoCheck). It is this browser that reads the pages, and
 * only as text: their scripts do not run, so no visit is counted.
 */
export default function SeoCheckPage() {
  const { say, lang, locale } = useAdminLang()
  const [result, setResult] = useState<CheckResult | null>(null)
  const [step, setStep] = useState<{ done: number; of: number } | null>(null)
  const stop = useRef<AbortController | null>(null)
  useEffect(() => { setResult(lastCheck()); return () => stop.current?.abort() }, [])

  const verdicts = useMemo(() => (result ? judge(result) : []), [result])
  const count = (grade: 'bad' | 'soft') => new Set(verdicts.filter((v) => v.rule.grade === grade).flatMap((v) => v.remarks.map((m) => m.path))).size

  const run = async () => {
    const abort = new AbortController()
    stop.current = abort
    setStep({ done: 0, of: 0 })
    try {
      const r = await scan((done, of) => setStep({ done, of }), abort.signal)
      keepCheck(r)
      setResult(r)
      toast.success(say('The site is checked', 'Сайт проверен'))
    } catch (err) {
      if (!abort.signal.aborted) { console.error('[seo check]', err); toast.error(say('The check did not finish. Try again.', 'Проверка не закончилась. Попробуйте ещё раз.')) }
    } finally { if (stop.current === abort) { stop.current = null; setStep(null) } }
  }

  const busy = step !== null
  const total = result?.pages.length ?? 0
  const clean = result ? cleanPages(result, verdicts) : 0
  const pagesWord = (n: number) => word(lang, n, ['page', 'pages'], ['страница', 'страницы', 'страниц'])
  const open = `${SITE_URL}/`

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Site check', 'Проверка сайта')}
        hint={result
          ? say(`Last checked ${new Date(result.at).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' })}`, `Последняя проверка: ${new Date(result.at).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' })}`)
          : say('Opens every page of the site the way a search robot does, and says what to fix', 'Открывает все страницы сайта, как поисковый робот, и говорит, что исправить')}
        action={busy
          ? <Button look="pill" onClick={() => stop.current?.abort()}>{say('Stop', 'Остановить')}</Button>
          : <Button onClick={run}><Icon name="list-magnifying-glass" size={16} />{result ? say('Check again', 'Проверить снова') : say('Check the site', 'Проверить сайт')}</Button>}
      />

      {busy && (
        <Panel className="mb-2" as="div">
          <div role="status" className="mb-3 flex items-baseline justify-between gap-4 text-[14px] text-adm-ink">
            <span>{step.of && step.done >= step.of ? say('Following the links', 'Проверяю ссылки') : say('Reading the pages', 'Читаю страницы')}</span>
            <span className="tabular-nums text-adm-dim">{step.of ? say(`${step.done} of ${step.of}`, `${step.done} из ${step.of}`) : ''}</span>
          </div>
          <Bar part={step.of ? step.done / step.of : 0} color={tone('red')} />
        </Panel>
      )}

      {!result ? !busy && (
        <Panel glow>
          <Empty
            title={say('The site has not been checked in this browser yet', 'В этом браузере сайт ещё не проверяли')}
            hint={say('It takes about half a minute. Nothing on the site changes, and the visits are not counted.', 'Займёт около полминуты. На сайте ничего не меняется, в статистику заходы не попадают.')}
          >
            <Button onClick={run}>{say('Check the site', 'Проверить сайт')}</Button>
          </Empty>
        </Panel>
      ) : (
        <div className={cx('space-y-2 transition-opacity duration-150', busy && 'opacity-50')}>
          <div className="grid gap-2 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
            <Panel glow className="flex flex-col justify-center !pb-2">
              <Gauge
                part={total ? clean / total : null}
                steps={[0.25, 0.5, 0.75, 1]}
                format={(v) => `${Math.round(v * 100)}%`}
                lit={clean >= total * 0.9 ? 'green' : clean >= total * 0.5 ? 'yellow' : 'red'}
                label={say(`${clean} of ${total} pages without remarks`, `${clean} из ${total} страниц без замечаний`)}
              >
                <p className="text-adm-ink"><Figure text={String(clean)} className="block text-[clamp(44px,13vw,64px)] leading-none" /></p>
                <p className="mt-2 text-[12px] leading-snug text-adm-dim">{say(`of ${total} ${pagesWord(total)}`, `из ${total} страниц`)}<br />{say('without remarks', 'без замечаний')}</p>
              </Gauge>
            </Panel>
            <div className={cx(TILES, 'rounded-adm-lg bg-adm-panel p-1 sm:grid-cols-3')}>
              <Insight title={say('To fix', 'Исправить')} text={say('Pages search loses or reads wrong', 'Страницы, которые поиск теряет или читает неверно')} value={String(count('bad'))} glow={count('bad') ? 'red' : 'green'} className="min-h-[112px] sm:min-h-[160px]" />
              <Insight title={say('To improve', 'Улучшить')} text={say('Pages that work and could say more', 'Страницы работают, но могут сказать больше')} value={String(count('soft'))} glow={count('soft') ? 'yellow' : 'green'} className="min-h-[112px] sm:min-h-[160px]" />
              <Insight title={say('In the sitemap', 'В карте сайта')} text={say('Pages offered to search, in three languages', 'Страниц предложено поиску, на трёх языках')} value={String(total)} className="min-h-[112px] sm:min-h-[160px]" />
            </div>
          </div>

          <div className="grid items-start gap-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <PartPanel part="seo" verdicts={verdicts.filter((v) => v.rule.part === 'seo')} wide />
            <div className="grid items-start gap-2 md:grid-cols-2 xl:grid-cols-1">
              {(['aeo', 'geo'] as const).map((part) => <PartPanel key={part} part={part} verdicts={verdicts.filter((v) => v.rule.part === part)} />)}
            </div>
          </div>
        </div>
      )}

      <div className="mt-2 grid gap-2 lg:grid-cols-2">
        <Panel>
          <PanelHead title={say('Tell the search engines', 'Сообщить поисковикам')} hint={say('New and changed pages are sent by themselves. The button sends all of them at once: after a big change of the site.', 'О новых и изменённых страницах сайт сообщает сам. Кнопка отправляет сразу все: после большого обновления.')} className="mb-4" />
          <NotifyIndexingButton />
        </Panel>
        <Panel>
          <PanelHead title={say('In the search engines’ own panels', 'В кабинетах поисковиков')} hint={say('Searches, positions and errors as Google and Yandex see them', 'Запросы, позиции и ошибки глазами Google и Яндекса')} className="mb-4" />
          <div className="flex flex-wrap gap-1.5">
            {([
              ['Google Search Console', 'https://search.google.com/search-console'],
              [say('Yandex Webmaster', 'Яндекс Вебмастер'), 'https://webmaster.yandex.ru/sites/'],
              ['Bing Webmaster', 'https://www.bing.com/webmasters'],
              [say('Speed of the homepage', 'Скорость главной'), `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(open)}`],
              [say('Data on the homepage', 'Разметка главной'), `https://search.google.com/test/rich-results?url=${encodeURIComponent(open)}`],
            ] as const).map(([name, href]) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={button('calm')}>{name}<Icon name="arrow-up-right" size={13} /></a>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}

/** Where what the rule found is changed, if that is in the panel. */
function fixOf(rule: string, path: string): string | null {
  const [, l, own = ''] = /^\/(?:(ru|uz)(?:\/|$))?(.*)$/.exec(path) ?? []
  const at = `page=${encodeURIComponent(own)}&lang=${l ?? 'en'}`
  if (/^(title|description)/.test(rule)) {
    if (isSeoPage(own)) return `/login/seo/pages?${at}`
    if (own.startsWith('insights/')) return '/login/insights'
    if (/^portfolio\/[^/]+$/.test(own)) return '/login/projects'
  }
  if (rule === 'faq') return `/login/seo/answers?${at}`
  if (rule === 'bots') return '/login/seo/ai'
  return null
}

function PartPanel({ part, verdicts, wide }: { part: Part; verdicts: Verdict[]; /** In two columns where there is room. */ wide?: boolean }) {
  const { say } = useAdminLang()
  const fine = verdicts.filter((v) => !v.remarks.length).length
  // What needs work first; two separate columns, so that an opened row does
  // not stretch the one beside it.
  const order = [...verdicts].sort((a, b) => weight(b) - weight(a))
  const columns = wide ? [order.slice(0, Math.ceil(order.length / 2)), order.slice(Math.ceil(order.length / 2))] : [order]
  return (
    <Panel flush className="p-1">
      <PanelHead title={say(...PARTS[part].name)} hint={say(...PARTS[part].hint)} className={HEAD} action={<span className="pt-1 text-[13px] tabular-nums text-adm-dim">{say(`${fine} of ${verdicts.length}`, `${fine} из ${verdicts.length}`)}</span>} />
      <div className={cx('grid items-start gap-[3px]', wide && 'md:grid-cols-2')}>
        {columns.map((list, i) => <ul key={i} className={TILES}>{list.map((v) => <li key={v.rule.id}><Row verdict={v} /></li>)}</ul>)}
      </div>
    </Panel>
  )
}

const FEW = 8

const weight = ({ rule, remarks }: Verdict) => (!remarks.length ? 0 : rule.grade === 'bad' ? 2 : 1)

function Row({ verdict: { rule, remarks } }: { verdict: Verdict }) {
  const { say } = useAdminLang()
  const [all, setAll] = useState(false)
  const ok = remarks.length === 0
  return (
    <details className={cx(TILE, 'group')}>
      <summary className={cx('flex min-h-[52px] cursor-pointer select-none list-none items-center gap-3 rounded-adm px-4 py-2.5 hover:bg-adm-pill [&::-webkit-details-marker]:hidden', PRESS, 'active:scale-[0.99]')}>
        <Icon name={ok ? 'check-circle' : rule.grade === 'bad' ? 'warning-circle' : 'warning'} size={18} className={ok ? 'text-adm-green' : rule.grade === 'bad' ? 'text-adm-red' : 'text-adm-yellow'} />
        <span className="min-w-0 flex-1 text-[14px] leading-snug text-adm-ink">{say(...rule.name)}</span>
        <span className="shrink-0 text-[13px] tabular-nums text-adm-soft">{ok ? say('fine', 'в порядке') : remarks.length}</span>
        <Icon name="caret-down" size={12} className="text-adm-dim transition-transform duration-150 ease-out group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4 pl-[46px]">
        <p className="text-[12px] leading-relaxed text-adm-dim">{say(...rule.why)}</p>
        {!ok && (
          <ul className="mt-3 space-y-2">
            {remarks.slice(0, all ? undefined : FEW).map((m, i) => {
              const fix = fixOf(rule.id, m.path)
              return (
                <li key={`${m.path}${i}`} className="flex items-start justify-between gap-3 text-[13px] leading-snug">
                  <span className="min-w-0">
                    <a href={m.path} target="_blank" rel="noopener" className="break-all text-adm-ink underline decoration-adm-ink/25 underline-offset-4 transition-colors duration-150 hover:decoration-adm-ink">{m.path}</a>
                    {m.note && <span className="mt-0.5 block text-[12px] text-adm-dim">{say(...m.note)}</span>}
                  </span>
                  {fix && <Link href={fix} className="-my-1 shrink-0 rounded-adm-sm px-2 py-1 font-medium text-adm-soft transition-colors duration-150 hover:bg-adm-ink/[0.06] hover:text-adm-ink">{say('Fix', 'Исправить')}</Link>}
                </li>
              )
            })}
          </ul>
        )}
        {remarks.length > FEW && !all && <Button look="calm" onClick={() => setAll(true)} className="mt-3">{say(`Show all ${remarks.length}`, `Показать все ${remarks.length}`)}</Button>}
      </div>
    </details>
  )
}
