import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

export const { redirect, permanentRedirect, usePathname, useRouter, getPathname } =
  createNavigation(routing)

export { Link } from './Link'
