import { redirect } from 'next/navigation'

// Redirect legacy /login/new → /login/projects/new
export default function LegacyNewPage() {
  redirect('/login/projects/new')
}
