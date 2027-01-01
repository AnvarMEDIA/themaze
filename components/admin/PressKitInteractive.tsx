'use client'

import { useAdminLang } from '@/components/admin/lang'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { indexNowMessage, type IndexNowReply } from '@/lib/indexNowStatus'
import type { PressKitData } from '@/lib/pressKit'
import { Button, Icon, PRESS, Panel, PanelHead, TILE, TILES, button } from './ui'

interface Props {
  kit: PressKitData
}

export function PressKitInteractive({ kit }: Props) {
  const { lang, say } = useAdminLang()
  const [pinging, setPinging] = useState(false)

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(say(`${label}: copied`, `${label}: скопировано`))
    } catch {
      toast.error(say('The browser did not allow copying: select the text and press ⌘C / Ctrl+C', 'Браузер не дал скопировать: выделите текст и нажмите ⌘C / Ctrl+C'))
    }
  }

  const pingIndex = async () => {
    setPinging(true)
    try {
      const res = await fetch('/api/admin/notify-indexing', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ urls: [kit.publicUrl, `${new URL(kit.publicUrl).origin}/ru${new URL(kit.publicUrl).pathname}`] }),
      })
      const reply = await res.json().catch(() => ({})) as IndexNowReply
      const { ok, text } = indexNowMessage(res.status, reply, lang)
      if (ok) toast.success(text)
      else toast.error(text, { duration: 6000 })
    } catch {
      toast.error(say('The site did not answer: check the connection', 'Нет связи с сайтом: проверьте интернет'))
    } finally {
      setPinging(false)
    }
  }

  return (
    <div className="space-y-2">
      <Panel className="flex flex-wrap items-center gap-2">
        <Button onClick={pingIndex} disabled={pinging}><Icon name="arrow-clockwise" size={15} />{pinging ? say('Sending…', 'Отправляю…') : say('Notify search engines', 'Сообщить поисковикам')}</Button>
        <Button look="calm" onClick={() => copy(say('Address of the page', 'Адрес страницы'), kit.publicUrl)}>{say('Copy the address', 'Скопировать адрес')}</Button>
        <code className="min-w-0 max-w-full truncate px-2 font-mono text-[13px] text-adm-dim">{kit.publicUrl}</code>
      </Panel>

      {(kit.project.coverImage || kit.project.images.length > 0) && (
        <Panel flush className="p-1">
          <PanelHead className={HEAD} title={say('Pictures', 'Картинки')} hint={say('Right-click to save, or drag into a tab', 'Сохраните правой кнопкой или перетащите во вкладку')} />
          <div className={`${TILES} grid-cols-2 md:grid-cols-4 lg:grid-cols-6`}>
            {[kit.project.coverImage, ...kit.project.images].filter(Boolean).map((url, i) => (
              <a key={url + i} href={url} target="_blank" rel="noopener noreferrer" download className={`${TILE} relative block aspect-[4/3] overflow-hidden ${PRESS}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-1.5 right-1.5 rounded-[8px] bg-adm-pill px-2 py-0.5 text-[12px] text-adm-ink">{i === 0 ? 'cover' : `#${i}`}</span>
              </a>
            ))}
          </div>
        </Panel>
      )}

      <Panel flush className="p-1">
        <PanelHead className={HEAD} title={say('Submit the case to design directories', 'Отправить кейс на площадки о дизайне')} />
        <ul className={`${TILES} md:grid-cols-2`}>
          {kit.submitLinks.map((l) => (
            <li key={l.label}>
              <a href={l.href} target="_blank" rel="noopener noreferrer" className={`${TILE} flex h-full items-start justify-between gap-3 p-4 hover:bg-adm-pill ${PRESS}`}>
                <span>
                  <span className="block text-[15px] text-adm-ink">{l.label}</span>
                  {l.note && <span className="mt-1 block text-[12px] text-adm-dim">{l.note}</span>}
                </span>
                <Icon name="arrow-up-right" size={15} className="mt-1 text-adm-soft" />
              </a>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel>
        <PanelHead className="mb-4" title={say('Share', 'Поделиться')} />
        <div className="flex flex-wrap gap-1.5">
          {kit.shareLinks.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={button('pill')}>{l.label}<Icon name="arrow-up-right" size={13} /></a>
          ))}
        </div>
      </Panel>

      <Panel flush className="p-1">
        <PanelHead className={HEAD} title={say('Texts to paste', 'Готовые тексты')} />
        <div className={TILES}>
          {kit.snippets.map((s) => (
            <div key={s.label} className={`${TILE} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] text-adm-ink">{s.label}</p>
                  {s.hint && <p className="mt-0.5 text-[12px] text-adm-dim">{s.hint}</p>}
                </div>
                <Button look="calm" onClick={() => copy(s.label, s.text)}>{say('Copy', 'Скопировать')}</Button>
              </div>
              <pre className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-adm-soft">
{s.text}
              </pre>
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <PanelHead className="mb-4" title={say('Hashtags', 'Хештеги')} action={<Button look="pill" onClick={() => copy('hashtag set', kit.hashtags.join(' '))}>{say('Copy all', 'Скопировать все')}</Button>} />
        <div className="flex flex-wrap gap-1">
          {kit.hashtags.map((h) => (
            <button key={h} type="button" onClick={() => copy('hashtag', h)} className={`min-h-[36px] rounded-[10px] bg-adm-card px-3 font-mono text-[13px] text-adm-ink hover:bg-adm-pill ${PRESS}`}>{h}</button>
          ))}
        </div>
      </Panel>
    </div>
  )
}

const HEAD = 'px-3 pb-4 pt-3 sm:px-4 sm:pt-4'
