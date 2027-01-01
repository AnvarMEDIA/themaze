import { Dashboard } from '@/components/admin/Dashboard'
import { SignIn } from '@/components/admin/SignIn'
import { getAdminSession } from '@/lib/auth'

/** One address for both: the password for somebody who is not in, the front page of the panel for somebody who is. */
export default async function LoginPage() {
  return (await getAdminSession()) ? <Dashboard /> : <SignIn />
}
