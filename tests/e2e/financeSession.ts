import type { Page } from '@playwright/test'
import { SignJWT } from 'jose'

/**
 * Past both doors of Finance and MFC, in Russian. The sessions are signed
 * with JWT_SECRET, so this works only with a server on this machine.
 */

const SECRET = process.env.JWT_SECRET
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 3100}`

export const SIGNED_IN = !!SECRET && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)

const token = (audience: string) => new SignJWT({ role: 'admin' })
  .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setIssuer('maze.uz/admin').setAudience(audience)
  .setSubject('admin').setExpirationTime('10m').sign(new TextEncoder().encode(SECRET))

export async function signIn(page: Page) {
  await page.context().addCookies([
    { name: 'maze_admin_token', value: await token('maze.uz/admin-ui'), url: BASE },
    { name: 'maze_finance_token', value: await token('maze.uz/finance'), url: BASE },
  ])
  await page.addInitScript(() => localStorage.setItem('maze_finance_lang', 'ru'))
}
