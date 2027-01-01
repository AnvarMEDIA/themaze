import { cookies, headers } from 'next/headers'
import { ADMIN_LANG_COOKIE, SAY, pickLang, type AdminLang, type Say } from './lang'

/** The panel's language for the request being answered: a page or an endpoint. */
export function adminLang(): AdminLang {
  return pickLang(cookies().get(ADMIN_LANG_COOKIE)?.value, headers().get('accept-language'))
}

export const adminSay = (): Say => SAY[adminLang()]

/** One sentence of an endpoint's answer, in the panel's language. */
export const adminText: Say = (en, ru) => adminSay()(en, ru)
