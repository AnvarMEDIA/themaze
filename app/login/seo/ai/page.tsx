'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useAdminLang } from '@/components/admin/lang'
import { useSeo, useUnsaved } from '@/components/admin/seo/parts'
import { AREA, Blank, Button, Empty, FillRow, HEAD, Icon, Labelled, PAGE, PageTitle, Panel, PanelHead, Switch, TILE, TILES, button, cx } from '@/components/admin/ui'
import type { Two } from '@/lib/admin/lang'
import { tone } from '@/lib/admin/theme'
import { AI_BOTS, type BotKind } from '@/lib/aiBots'
import { LLMS_MAX } from '@/lib/seoSettings'
import { AI_SOURCES } from '@/lib/stats/model'

const KINDS: readonly { kind: BotKind; name: Two; hint: Two }[] = [
  { kind: 'answers', name: ['Search inside assistants', 'Поиск внутри нейросетей'], hint: ['They name the studio and link to it. Closed ones will not.', 'Называют студию и ставят ссылку. Закрытые этого не сделают.'] },
  { kind: 'visit', name: ['At a person’s request', 'По просьбе человека'], hint: ['Come when somebody asks the assistant about a page.', 'Приходят, когда человек спросил о странице.'] },
  { kind: 'training', name: ['Learning', 'Обучение'], hint: ['Texts for future models: this is how they come to know the studio.', 'Тексты для будущих моделей: так они узнают о студии.'] },
]

/** Questions a client could ask, to see whether the studio is named. */
const ASK: readonly Two[] = [
  ['Which branding agencies are there in Tashkent?', 'Какие брендинговые агентства есть в Ташкенте?'],
  ['Who makes logos and brand identity in Uzbekistan?', 'Кто делает логотипы и фирменный стиль в Узбекистане?'],
  ['What is known about MAZE Studio in Tashkent?', 'Что известно о MAZE Studio в Ташкенте?'],
]
const ASSISTANTS: readonly [name: Two, address: (q: string) => string][] = [
  [['ChatGPT', 'ChatGPT'], (q) => `https://chatgpt.com/?q=${q}`],
  [['Claude', 'Claude'], (q) => `https://claude.ai/new?q=${q}`],
  [['Perplexity', 'Perplexity'], (q) => `https://www.perplexity.ai/search?q=${q}`],
  [['Google', 'Google'], (q) => `https://www.google.com/search?q=${q}`],
  [['Yandex', 'Яндекс'], (q) => `https://yandex.ru/search/?text=${q}`],
]

/** What assistants may read, what they are told besides, and who comes from them. */
export default function SeoAiPage() {
  const { say } = useAdminLang()
  const { data, error, saving, save } = useSeo()
  const [closed, setClosed] = useState<string[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const want = useRef<string[]>([])
  const line = useRef<Promise<unknown>>(Promise.resolve())

  const shut = closed ?? data?.seo.closedBots ?? []
  const text = note ?? data?.seo.llms ?? ''
  const dirty = note !== null && note.trim() !== (data?.seo.llms ?? '')
  useUnsaved(dirty)

  /** At once; several in a row are sent one after another, each with all of them. */
  const put = (next: string[]) => {
    want.current = next
    setClosed(next)
    line.current = line.current.then(async () => {
      if (want.current !== next) return
      if (!(await save({ closedBots: next })) && want.current === next) setClosed(null)
    })
  }

  if (error) return error
  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Assistants', 'Нейросети')}
        hint={say('What ChatGPT, Claude, Perplexity, Gemini and Alice know about the studio, and who comes from them', 'Что знают о студии ChatGPT, Claude, Perplexity, Gemini и Алиса и кто от них приходит')}
      />

      <div className="grid items-start gap-2 lg:grid-cols-2">
        <Visits />
        <Panel flush className="p-1">
          <PanelHead className={HEAD} title={say('Do they name the studio?', 'Называют ли они студию?')} hint={say('Opens the assistant with a client’s question in it', 'Откроет нейросеть с вопросом клиента')} />
          <ul className={TILES}>
            {ASK.map((q) => (
              <li key={q[0]} className={cx(TILE, 'px-4 py-3')}>
                <p className="text-[14px] leading-snug text-adm-ink">{say(...q)}</p>
                <p className="-ml-2 mt-1 flex flex-wrap">
                  {ASSISTANTS.map(([name, address]) => (
                    <a key={name[0]} href={address(encodeURIComponent(say(...q)))} target="_blank" rel="noopener noreferrer" className={button('quiet', '!h-10 !px-2 text-[13px] sm:!h-8')}>{say(...name)}<Icon name="arrow-up-right" size={11} /></a>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel flush className="mt-2 p-1">
        <PanelHead
          className={HEAD}
          title={say('Who may read the site', 'Кому можно читать сайт')}
          hint={say('Written in robots.txt at once. Ordinary search by Google and Yandex does not depend on these switches.', 'Сразу попадает в robots.txt. Обычный поиск Google и Яндекса от этих переключателей не зависит.')}
          action={<a href="/robots.txt" target="_blank" rel="noopener" className={button('calm')}>robots.txt<Icon name="arrow-up-right" size={13} /></a>}
        />
        {!data ? <Blank className="h-[420px] !rounded-adm !bg-adm-card" /> : (
          <div className="grid items-start gap-[3px] lg:grid-cols-3">
            {KINDS.map(({ kind, name, hint }) => {
              const bots = AI_BOTS.filter((b) => b.kind === kind)
              const open = bots.filter((b) => !shut.includes(b.id)).length
              return (
                <section key={kind} aria-label={say(...name)}>
                  <div className={cx(TILE, 'mb-[3px] px-4 py-3')}>
                    <h3 className="flex items-baseline justify-between gap-3 text-[15px] font-normal text-adm-ink">{say(...name)}<span className="text-[12px] tabular-nums text-adm-dim">{say(`${open} of ${bots.length}`, `${open} из ${bots.length}`)}</span></h3>
                    <p className="mt-1 text-[12px] leading-snug text-adm-dim">{say(...hint)}</p>
                  </div>
                  <ul className={TILES}>
                    {bots.map((b) => (
                      <li key={b.id} className={cx(TILE, 'flex items-start justify-between gap-4 px-4 py-3')}>
                        <span className="min-w-0">
                          <span className="block text-[14px] text-adm-ink">{b.company === 'Яндекс' ? say('Yandex', 'Яндекс') : b.company}<span className="ml-2 break-all text-[12px] text-adm-dim">{b.id}</span></span>
                          <span className="mt-0.5 block text-[12px] leading-snug text-adm-dim">{say(...b.what)}</span>
                        </span>
                        <Switch on={!shut.includes(b.id)} label={say(`Let ${b.id} in`, `Впускать ${b.id}`)} onChange={(on) => put(on ? shut.filter((id) => id !== b.id) : [...shut, b.id])} />
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
      </Panel>

      <Panel className="mt-2">
        <PanelHead
          className="mb-4"
          title={say('What to tell them besides', 'Что рассказать им дополнительно')}
          hint={say('llms.txt is a short guide to the site for assistants. Services, cases, answers and contacts are in it already. Here: facts that are on no page.', 'llms.txt — короткий путеводитель по сайту для нейросетей. Услуги, кейсы, ответы и контакты в нём уже есть. Здесь — факты, которых нет на страницах.')}
          action={<span className="flex flex-wrap gap-1.5">{['/llms.txt', '/llms-full.txt'].map((f) => <a key={f} href={f} target="_blank" rel="noopener" className={button('calm')}>{f.slice(1)}<Icon name="arrow-up-right" size={13} /></a>)}</span>}
        />
        <Labelled label={say('Text in English, one fact on a line', 'Текст на английском, один факт в строке')} hint={`${text.length} / ${LLMS_MAX}`}>
          <textarea
            value={text}
            disabled={!data}
            onChange={(e) => setNote(e.target.value)}
            maxLength={LLMS_MAX}
            rows={7}
            lang="en"
            placeholder={'- Works in Russian, Uzbek and English\n- Takes projects from other countries remotely'}
            className={AREA}
          />
        </Labelled>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button disabled={!dirty || saving} onClick={async () => { if (await save({ llms: text.trim() }, say('Saved: it is in llms.txt', 'Сохранено: текст уже в llms.txt'))) setNote(null) }}>{saving && dirty ? say('Saving…', 'Сохраняю…') : say('Save', 'Сохранить')}</Button>
          {dirty && <Button look="calm" onClick={() => setNote(null)}>{say('Undo', 'Отменить')}</Button>}
        </div>
      </Panel>
    </div>
  )
}

/** People who came by a link in an assistant's answer, by the site's own statistics. */
function Visits() {
  const { say } = useAdminLang()
  const [rows, setRows] = useState<[string, number][] | 'failed' | null>(null)
  useEffect(() => {
    fetch('/api/analytics/stats?period=30', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error()
        const { totals } = await r.json() as { totals: { sources: Record<string, number> } }
        setRows(AI_SOURCES.map((name): [string, number] => [name, totals.sources[name] ?? 0]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]))
      })
      .catch(() => setRows('failed'))
  }, [])
  const list = Array.isArray(rows) ? rows : []
  const sum = list.reduce((n, [, v]) => n + v, 0)
  return (
    <Panel flush glow className="p-1">
      <PanelHead className={HEAD} title={say('Visitors from assistants', 'Кто пришёл от нейросетей')} hint={say('In the last 30 days', 'За последние 30 дней')} action={<Link href="/login/stats" className={button('calm')}>{say('Statistics', 'Статистика')}</Link>} />
      {rows === null ? <Blank className="h-[170px] !rounded-adm !bg-adm-card" />
        : rows === 'failed' ? <Empty title={say('The statistics did not load', 'Статистика не загрузилась')} hint={say('Everything else on this screen works.', 'Остальное на этом экране работает.')} className="!py-9" />
        : !sum ? <Empty title={say('Nobody yet', 'Пока никого')} hint={say('Visits are counted when a person presses a link in the answer. A mention without a link is not seen here.', 'Считаются переходы по ссылке из ответа. Упоминание без ссылки здесь не видно.')} className="!py-9" />
        : <ul className={TILES}>{list.map(([name, n]) => <li key={name}><FillRow part={n / list[0][1]} color={tone('blue')} value={n} count={`${Math.round((n / sum) * 100)}%`}>{name === 'Алиса' ? say('Alice', 'Алиса') : name}</FillRow></li>)}</ul>}
    </Panel>
  )
}
