import { word, type AdminLang } from './admin/lang'

/**
 * What an IndexNow submission's answer means, in words for the admin's
 * toasts (components/admin/NotifyIndexingButton, PressKitInteractive).
 * Client-safe: lib/indexing itself is server-only. The codes are the
 * protocol's (https://www.indexnow.org/documentation).
 */

/** What /api/admin/notify-indexing answers (lib/indexing, IndexNowResult). */
export interface IndexNowReply {
  ok?: boolean
  status?: number
  submitted?: number
}

export function indexNowMessage(httpStatus: number, reply: IndexNowReply, lang: AdminLang): { ok: boolean; text: string } {
  const say = (en: string, ru: string) => (lang === 'en' ? en : ru)
  if (httpStatus === 401) return { ok: false, text: say('You have been signed out. Sign in again.', 'Сессия админки закончилась — войдите заново.') }
  const n = reply.submitted ?? 0
  const urls = `${n} ${word(lang, n, ['address', 'addresses'], ['адрес', 'адреса', 'адресов'])}`
  if (reply.ok) {
    if (n === 0) return { ok: true, text: say('IndexNow: nothing to send', 'IndexNow: отправлять нечего') }
    // 202: the addresses are taken, the key file is still being checked.
    return { ok: true, text: say(`IndexNow took ${urls}`, `IndexNow принял ${urls}`) + (reply.status === 202 ? say(' · the key is still being checked', ' · ключ ещё проверяется') : '') }
  }
  const failed = (() => {
    switch (reply.status) {
      case undefined:
        return httpStatus >= 400
          ? say(`Could not send (error ${httpStatus})`, `Не удалось отправить (ошибка ${httpStatus})`)
          : say('IndexNow did not answer: try again later', 'Нет связи с IndexNow — повторите позже')
      case 400:
        return say('IndexNow: wrong request (400)', 'IndexNow: неверный запрос (400)')
      case 403:
        return say('IndexNow refused the key (403): the site has no key file, or another key is in it', 'IndexNow не принял ключ (403): файла ключа на сайте нет, или в нём другой ключ')
      case 422:
        return say('IndexNow refused the addresses (422): they are not of this site or of its key file', 'IndexNow отклонил адреса (422): они не относятся к сайту или к его файлу ключа')
      case 429:
        return say('IndexNow: too many requests (429), try again later', 'IndexNow: слишком много отправок (429) — повторите позже')
      default:
        return say(`IndexNow answered with error ${reply.status}`, `IndexNow ответил ошибкой ${reply.status}`)
    }
  })()
  return { ok: false, text: failed }
}
