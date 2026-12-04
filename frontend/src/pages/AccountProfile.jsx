import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { Resource, Skeleton } from '../components/ui'
import MySubscriptions from '../features/subscriptions/MySubscriptions'
import AccountSummary, { AccountHero } from '../features/profile/AccountSummary'
import PageHero from '../components/shell/PageHero'
import EditProfileModal from '../features/profile/EditProfileModal'
import PasswordModal from '../features/profile/PasswordModal'
import GatePass from '../features/profile/GatePass'
import { ROLE_LINKS, DEFAULT_LINKS } from '../features/profile/accountLinks.config'

function AccountSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  )
}

export default function AccountProfile() {
  const { user } = useAuth()
  const account = useResource('/users/me')
  const [dialog, setDialog] = useState(null)
  const links = ROLE_LINKS[user.role] || DEFAULT_LINKS
  const close = () => setDialog(null)

  return (
    <Resource resource={account} skeleton={<><PageHero /><AccountSkeleton /></>}>
      {(profile) => (
        <div className="space-y-6">
          <AccountHero profile={profile} onEdit={() => setDialog('edit')} />
          <AccountSummary profile={profile} />

          <nav aria-label="اختصارات حسابك">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {links.map(([to, label, Icon]) => (
                <li key={to}>
                  <Link to={to} className="card-interactive flex min-h-[56px] items-center gap-3 p-4">
                    <Icon size={19} className="shrink-0 text-brand-700" aria-hidden="true" />
                    <span className="text-sm font-bold text-ink-800">{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-grape-50 text-grape-700"><LockKeyhole size={19} aria-hidden="true" /></span>
              <div>
                <h2 className="section-title">الأمان وكلمة المرور</h2>
                <p className="text-xs text-ink-500">حدّث كلمة المرور بانتظام لحماية حسابك</p>
              </div>
            </div>
            <button type="button" onClick={() => setDialog('password')} className="btn-soft w-full sm:w-auto">تغيير كلمة المرور</button>
          </section>

          {user.role === 'STUDENT' && <MySubscriptions />}
          {user.role === 'STUDENT' && <GatePass />}
          {dialog === 'edit' && <EditProfileModal profile={profile} onClose={close} onSaved={(p) => { account.setData(p); close() }} />}
          {dialog === 'password' && <PasswordModal onClose={close} />}
        </div>
      )}
    </Resource>
  )
}
