'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { send, unlockHref } from '@/components/admin/finance/access'
import { useLoad } from '@/components/admin/finance/useLoad'
import { PageHead, Waiting } from '@/components/admin/finance/mfc/MfcNav'
import { Button, Card, CardHead, Chip, Icon, Page } from '@/components/admin/finance/mfc/ui'

interface Status {
  hasToken: boolean
  linked: boolean
  linkedAt: string | null
  lastMessageAt: string | null
  timeZone: string
  todayThere: string
  pendingCode: { code: string; expiresAt: string } | null
  webhook: { expected: string; registered: boolean; url: string; pending: number; lastError: string }
}

const ZONES = ['Asia/Tashkent', 'Asia/Almaty', 'Asia/Dubai', 'Europe/Moscow', 'Europe/London', 'UTC']
const EXAMPLES = ['такси 25000', '25к продукты', 'вчера кафе 45 000 обед с Аброром', '20$ подписка', 'такси 25000, обед 40000']
const RULES = [
  { icon: 'money', key: 'amount' },
  { icon: 'list-bullets', key: 'many' },
  { icon: 'calendar-blank', key: 'date' },
  { icon: 'note-pencil', key: 'note' },
  { icon: 'chat-circle-text', key: 'ask' },
] as const

export default function MfcTelegramPage() {
  const router = useRouter()
  const { t, locale } = useFinanceLang()
  const [st, setSt] = useState<Status | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const { state, load } = useLoad<[Status]>(['/api/finance/mfc/telegram/setup'], setSt)

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(action)
    try {
      const res = await send('/api/finance/mfc/telegram/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      })
      if (res.status === 401) { router.push(unlockHref()); return }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(t(`tg.err.${body.error ?? 'failed'}`)); return }
      if (action === 'test') toast.success(t('tg.testSent'))
      else { setSt(body); toast.success(t('mfc.saved')) }
    } catch {
      toast.error(t('toast.saveFail'))
    } finally {
      setBusy(null)
    }
  }

  if (state !== 'ready' || !st) {
    return <Waiting title={t('tg.title')} width={960} blocks={['h-20', 'h-64']} onRetry={state === 'failed' ? load : undefined} />
  }

  const ready = st.hasToken && st.linked && st.webhook.registered
  const clock = (timeZone: string) => new Date().toLocaleTimeString(locale, { timeZone, hour: '2-digit', minute: '2-digit' })

  return (
    <Page width={960}>
      <PageHead title={t('tg.title')} sub={t('tg.subtitle')} />

      {/* State, in one line, before any of the machinery. */}
      <Card className={`mb-4 flex items-start gap-3 !py-4 ${ready ? '!border-mfc-lime/25 !bg-mfc-lime/[0.05]' : ''}`}>
        <Icon name={ready ? 'check-circle-fill' : 'warning-circle-fill'} size={22} className={ready ? 'text-mfc-lime' : 'text-mfc-warn'} />
        <div className="min-w-0">
          <p className="text-[14px] font-medium leading-snug text-mfc-ink">
            {ready ? t('tg.ready') : !st.hasToken ? t('tg.noToken') : !st.webhook.registered ? t('tg.notRegistered') : t('tg.notLinked')}
          </p>
          {!st.hasToken && <p className="mt-1 break-words text-[13px] leading-snug text-mfc-dim">{t('tg.noTokenHint')}</p>}
          {ready && st.lastMessageAt && (
            <p className="mt-1 text-[13px] text-mfc-dim">
              {t('tg.lastMessage', { when: new Date(st.lastMessageAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) })}
            </p>
          )}
          {st.webhook.lastError && <p className="mt-1 break-words text-[13px] text-mfc-bad">{st.webhook.lastError}</p>}
        </div>
      </Card>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardHead
              title={t('tg.connectTitle')}
              action={(st.linked || st.webhook.registered) && (
                <Button look="danger" onClick={() => act('disconnect')} disabled={busy !== null} className="-mr-3 -mt-2 px-3 text-[13px]">{t('tg.disconnect')}</Button>
              )}
            />
            <p className="mt-2 text-[13px] leading-relaxed text-mfc-soft">{t('tg.connectBody')}</p>

            {st.pendingCode && (
              <div className="mt-4 rounded-[16px] border border-mfc-lime/30 bg-mfc-lime/[0.06] p-4">
                <p className="text-[13px] text-mfc-soft">{t('tg.sendThis')}</p>
                <p className="my-1.5 select-all text-[24px] font-bold tracking-[0.12em] tabular-nums text-mfc-lime">/link {st.pendingCode.code}</p>
                <p className="text-[12px] text-mfc-dim">
                  {t('tg.codeExpires', { when: new Date(st.pendingCode.expiresAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {/* What is connected needs no loud button to connect it again. */}
              <Button look={st.linked ? 'calm' : 'main'} onClick={() => act('connect')} disabled={!st.hasToken || busy !== null}>
                <Icon name="link-simple" />{busy === 'connect' ? t('common.saving') : st.linked ? t('tg.reconnect') : t('tg.connect')}
              </Button>
              {st.linked && (
                <Button look="calm" onClick={() => act('test')} disabled={busy !== null}><Icon name="paper-plane-tilt" />{t('tg.test')}</Button>
              )}
            </div>
          </Card>

          {/* Which calendar "today" means */}
          <Card>
            <CardHead title={t('tg.tzTitle')} hint={t('tg.tzBody')} />
            <div className="mt-4 grid grid-cols-2 gap-2">
              {ZONES.map((z) => (
                <Chip key={z} on={st.timeZone === z} onClick={() => act('timezone', { timeZone: z })} disabled={busy !== null} className="!h-11 justify-between !rounded-mfc-ctl">
                  <span className="truncate">{t(`tg.zone.${z}`)}</span>
                  <span className="text-[12px] tabular-nums opacity-80">{clock(z)}</span>
                </Chip>
              ))}
            </div>
          </Card>
        </div>

        {/* What to write: as it looks in the chat, then the rules one by one. */}
        <Card>
          <CardHead title={t('tg.howTitle')} />
          <ul className="mt-4 flex flex-col items-end gap-1.5 rounded-[16px] bg-mfc-inset p-3">
            {EXAMPLES.map((ex) => (
              <li key={ex} className="max-w-full rounded-[14px] rounded-br-[4px] bg-mfc-lime/[0.13] px-3 py-1.5 text-[14px] leading-snug text-mfc-ink">{ex}</li>
            ))}
          </ul>
          <ul className="mt-5 space-y-3.5">
            {RULES.map(({ icon, key }) => (
              <li key={key} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-mfc-inset text-mfc-soft"><Icon name={icon} /></span>
                <span className="text-[13px] leading-relaxed text-mfc-dim">
                  <span className="font-medium text-mfc-ink">{t(`tg.rule.${key}`)}</span><br />{t(`tg.rule.${key}Text`)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  )
}
