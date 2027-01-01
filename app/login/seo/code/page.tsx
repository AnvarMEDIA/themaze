'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { useSay } from '@/components/admin/lang'
import { ABOVE, SaveBar, useSeo, useUnsaved } from '@/components/admin/seo/parts'
import { AREA, Blank, Button, Icon, Labelled, PAGE, PageTitle, Panel, PanelHead, Switch, Tag, cx } from '@/components/admin/ui'
import type { Two } from '@/lib/admin/lang'
import { tone } from '@/lib/admin/theme'
import { CODE_MAX, NO_CODE, type SiteCode } from '@/lib/seoSettings'
import { codeHints, codeProblem } from '@/lib/siteCode'

type Field = 'head' | 'bodyStart' | 'bodyEnd'

const FIELDS: readonly { id: Field; name: Two; hint: Two; example: string; rows: number }[] = [
  {
    id: 'head', name: ['Head', 'Head'],
    hint: ['Inside <head>: counters, proof of ownership for Google and Yandex, pixels.', 'Внутри <head>: счётчики, подтверждение сайта в Google и Яндексе, пиксели.'],
    example: '<meta name="google-site-verification" content="…">\n<script async src="https://…"></script>', rows: 9,
  },
  {
    id: 'bodyStart', name: ['Body, at the beginning', 'Body, в начале'],
    hint: ['Right after <body> opens. Usually the <noscript> part of a counter.', 'Сразу после открытия <body>. Обычно часть счётчика с <noscript>.'],
    example: '<noscript>…</noscript>', rows: 5,
  },
  {
    id: 'bodyEnd', name: ['Body, at the end', 'Body, в конце'],
    hint: ['Before </body>: chats, call-back widgets, everything that can wait for the page.', 'Перед </body>: чаты, виджеты звонка и всё, что может подождать страницу.'],
    example: '<script>…</script>', rows: 7,
  },
]

const empty = (c: SiteCode) => !c.head.trim() && !c.bodyStart.trim() && !c.bodyEnd.trim()

/** Code of other services on every public page (components/SiteCode); the panel never carries it. */
export default function SeoCodePage() {
  const say = useSay()
  const { data, error, saving, save } = useSeo()
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({})

  const kept = data?.seo.code ?? NO_CODE
  const code: SiteCode = { ...kept, ...draft }
  const dirty = FIELDS.some((f) => code[f.id] !== kept[f.id])
  const wrong = FIELDS.filter((f) => codeProblem(code[f.id], f.id === 'head' ? 'head' : 'body'))
  useUnsaved(dirty)

  const store = async (on: boolean) => {
    if (await save({ code: { ...code, on: on && !empty(code) } }, on && !empty(code)
      ? say('Saved: the code is on the site', 'Сохранено: код уже на сайте')
      : say('Saved. The code is not on the site.', 'Сохранено. На сайте кода нет.'))) setDraft({})
  }
  /** At once, and only what is saved: a half-written text stays in its field. */
  const turn = async (on: boolean) => {
    if (await save({ code: { ...kept, on } })) toast.success(on ? say('The code is on the site', 'Код включён на сайте') : say('The code is off the site', 'Код убран с сайта'), ABOVE)
  }

  if (error) return error
  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Head & Body', 'Head и Body')}
        hint={say('Code of other services for every page of the site: analytics, pixels, chats, proof of ownership', 'Код сторонних сервисов для всех страниц сайта: аналитика, пиксели, чаты, подтверждение прав')}
      />
      {!data ? <Blank className="h-[640px]" /> : (
        <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-2">
            {FIELDS.map((f) => {
              const value = code[f.id], problem = codeProblem(value, f.id === 'head' ? 'head' : 'body'), hints = codeHints(value)
              return (
                <Panel key={f.id}>
                  <Labelled label={say(...f.name)} hint={say(...f.hint)}>
                    <textarea
                      value={value}
                      onChange={(e) => setDraft((d) => ({ ...d, [f.id]: e.target.value }))}
                      rows={f.rows}
                      maxLength={CODE_MAX}
                      placeholder={f.example}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      aria-invalid={problem ? true : undefined}
                      aria-describedby={problem ? `${f.id}-problem` : undefined}
                      className={cx(AREA, 'overflow-x-auto whitespace-pre font-mono sm:!text-[13px]', problem && '!border-adm-red')}
                    />
                  </Labelled>
                  {problem && (
                    <p id={`${f.id}-problem`} role="status" className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-adm-red-ink">
                      <Icon name="warning-circle" size={16} className="mt-px" />
                      <span>{say(`Line ${problem.line}. `, `Строка ${problem.line}. `)}{say(...problem.says)}</span>
                    </p>
                  )}
                  {hints.map((h) => (
                    <p key={h[0]} className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-adm-yellow-ink"><Icon name="warning" size={16} className="mt-px" /><span>{say(...h)}</span></p>
                  ))}
                </Panel>
              )
            })}
          </div>

          <div className="space-y-2 max-lg:order-first lg:sticky lg:top-[72px]">
            <Panel glow={kept.on}>
              <div className="flex items-start justify-between gap-4">
                <PanelHead title={say('On the site', 'На сайте')} hint={empty(kept)
                  ? say('Nothing is saved yet', 'Пока ничего не сохранено')
                  : kept.on ? say('The saved code is on every public page', 'Сохранённый код стоит на всех страницах сайта') : say('The code is kept here and is not on the site', 'Код хранится здесь, на сайте его нет')} />
                <Switch on={kept.on} disabled={saving || empty(kept)} onChange={turn} label={say('The code is on the site', 'Код стоит на сайте')} />
              </div>
              {!empty(kept) && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {FIELDS.filter((f) => kept[f.id].trim()).map((f) => <Tag key={f.id} color={tone(kept.on ? 'green' : 'step3')}>{say(...f.name)}</Tag>)}
                </div>
              )}
            </Panel>
            <Panel>
              <PanelHead title={say('Before you paste', 'Прежде чем вставить')} className="mb-3" />
              <ul className="list-disc space-y-2 pl-4 text-[13px] leading-relaxed text-adm-soft">
                <li>{say('Google Tag Manager and Yandex Metrica are on the site already. A second copy counts every visit twice.', 'Google Tag Manager и Яндекс Метрика на сайте уже стоят. Вторая копия посчитает каждый визит дважды.')}</li>
                <li>{say('The code runs at once, before the visitor agrees to cookies. What must wait for that goes into Tag Manager.', 'Код запускается сразу, до согласия на cookies. То, что должно его ждать, добавляйте через Tag Manager.')}</li>
                <li>{say('Only from services you trust: such code can change a page and see what is typed in a form.', 'Только от сервисов, которым доверяете: такой код может менять страницу и видеть, что вводят в форму.')}</li>
                <li>{say('The panel never carries this code.', 'В админке этот код не работает никогда.')}</li>
              </ul>
            </Panel>
          </div>
        </div>
      )}
      <SaveBar
        shown={dirty}
        saving={saving}
        blocked={wrong.length > 0}
        label={kept.on || empty(code) ? undefined : say('Save and switch on', 'Сохранить и включить')}
        onSave={() => store(true)}
        onUndo={() => setDraft({})}
      >
        {!kept.on && !empty(code) && <Button look="calm" onClick={() => store(false)} disabled={saving}>{say('Only save', 'Только сохранить')}</Button>}
      </SaveBar>
    </div>
  )
}
