import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LockKeyhole, ShieldCheck } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import { safeReturnTo } from '../lib/returnTo'
import { ACADEMY_KEY } from '../lib/session'
import { apiErrorMessage, isAccountBlocked } from '../lib/apiError'
import { Skeleton } from '../components/ui'
import EmailCodeEntry from '../components/EmailCodeEntry'
import JoinWithCourse from '../features/auth/register/JoinWithCourse'
import AuthShell from '../features/auth/AuthShell'
import PasswordSignIn from '../features/auth/PasswordSignIn'
import { FormAlert } from '../features/auth/fields'
import { useBlockedNotice, useEmailCodeStatus } from '../features/auth/authHooks'

const METHODS = [
  { id: 'code', label: 'الطالب: كود على الإيميل', lead: 'اكتب إيميل حساب الطالب، وهيجيلك كود تدخل بيه.' },
  { id: 'password', label: 'اسم المستخدم وكلمة المرور', lead: 'ادخل ببيانات حسابك: طالب، مدرس، سنتر، أو إدارة.' },
]
const HEAD_OFFICE_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER']
const TAB = { on: 'bg-white text-brand-800 ', off: 'text-ink-600 hover:text-ink-900' }

export default function Login() {
  usePageMeta({ title: 'تسجيل الدخول', path: '/login', noindex: true })
  const { user, login, loginWithToken } = useAuth()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const emailCode = useEmailCodeStatus()
  const [picked, setPicked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useBlockedNotice()

  const academy = params.get('academy')
  // Signing in from a course on a teacher's page: that course is added to the account right after.
  const course = params.get('course')
  const destination = safeReturnTo(params.get('returnTo'))
  const { data: profile } = useResource(`/public/academies/${encodeURIComponent(academy || 'default')}`, { select: (d) => d.profile })

  // A student who came from a course on a teacher's page: it is added to their account first, with its own retry.
  if (user?.role === 'STUDENT' && course && academy) return <JoinWithCourse slug={academy} courseId={course} />
  if (user && !busy) return <Navigate to={destination} replace />

  // Students sign in with an emailed code when it is switched on; everyone else keeps the password.
  const method = METHODS.find((m) => m.id === (picked ?? (emailCode.ready ? 'code' : 'password')))
  const fromTeacher = Boolean(profile && academy)

  const finishLogin = async (account) => {
    if (account.role === 'STUDENT' && course && academy) return undefined
    // An admin signing in from a teacher's own login link (?academy=...) works inside that teacher's space;
    // the plain /login is head office. Only the spaces this admin manages are in their list.
    if (fromTeacher && HEAD_OFFICE_ROLES.includes(account.role)) {
      const space = await api.get('/academies').then((r) => r.data.find((a) => a.slug === profile.slug)).catch(() => null)
      if (space) sessionStorage.setItem(ACADEMY_KEY, JSON.stringify({ id: space.id, name: space.name, slug: space.slug }))
    }
    return nav(destination)
  }

  /** Rejects with the request error, except a blocked account: that has its own notice. */
  const signIn = async (username, password) => {
    setBusy(true); setBlocked('')
    try {
      await finishLogin(await login(username, password))
    } catch (e) {
      if (!isAccountBlocked(e)) throw e
      setBlocked(apiErrorMessage(e, 'حسابك موقوف.'))
    } finally {
      setBusy(false)
    }
  }

  const registerHref = academy ? `/register?academy=${encodeURIComponent(academy)}${course ? `&course=${course}` : ''}` : '/register'

  return (
    <AuthShell title="أهلاً بيك من جديد"
      lead={<>{fromTeacher && <span className="block font-semibold text-ink-900">الدخول لمساحة {profile.name}</span>}{method.lead}</>}
      back={fromTeacher ? { to: `/t/${profile.slug}`, label: 'صفحة المستر' } : undefined}
      footer={(
        <>
          <p className="mt-8 text-center text-sm text-ink-600">
            لسه معندكش حساب؟{' '}
            <Link to={registerHref} className="font-bold text-brand-700 hover:text-brand-900">اعمل حساب جديد</Link>
          </p>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-500"><ShieldCheck size={14} aria-hidden="true" /> اتصال آمن · حسابك وبياناتك محمية</p>
        </>
      )}>
      {blocked && <div className="mt-6"><FormAlert tone="warning" icon={LockKeyhole} title="الحساب ده موقوف">{blocked}</FormAlert></div>}

      {emailCode.loading ? (
        <div className="mt-6 space-y-5" role="status" aria-label="جارٍ التحميل">
          <Skeleton className="h-[52px] w-full" /><Skeleton className="h-11 w-full" /><Skeleton className="h-[52px] w-full rounded-full" />
        </div>
      ) : (
        <>
          {emailCode.ready && (
            <div role="group" aria-label="طريقة الدخول" className="mt-6 grid grid-cols-2 gap-1 rounded-2xl bg-ink-100 p-1">
              {METHODS.map((m) => (
                <button key={m.id} type="button" disabled={busy} aria-pressed={m.id === method.id} onClick={() => setPicked(m.id)}
                  className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-semibold transition duration-150 ${m.id === method.id ? TAB.on : TAB.off}`}>
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {method.id === 'code'
            ? <EmailCodeEntry onBusyChange={setBusy} onVerified={async (data) => finishLogin(await loginWithToken(data.accessToken))} />
            : <PasswordSignIn onSignIn={signIn} pending={busy} />}
        </>
      )}
    </AuthShell>
  )
}
