import { Link, Navigate } from 'react-router-dom'
import { usePageMeta } from '../lib/seo'
import EmailCodeEntry from '../components/EmailCodeEntry'
import AuthShell from '../features/auth/AuthShell'
import { registerAside } from '../features/auth/authContent'
import { useRegisterForm } from '../features/auth/register/useRegisterForm'
import AccountStep from '../features/auth/register/AccountStep'
import EnrollStep from '../features/auth/register/EnrollStep'
import WelcomeStep from '../features/auth/register/WelcomeStep'
import ChoiceSummary from '../features/auth/register/ChoiceSummary'
import JoinWithCourse from '../features/auth/register/JoinWithCourse'

const SCREENS = {
  account: { step: 1, title: 'إنشاء حساب جديد', lead: 'خطوة 1 من 3: بيانات الحساب' },
  enroll: { step: 2, title: 'مدرسك وسنتك وكورسك', lead: 'خطوة 2 من 3: اتملت من الكورس اللي اخترته، راجعها بس' },
  verify: { step: 2, title: 'أكد إيميلك وادخل', lead: 'اكتب الكود اللي هيوصلك على بريدك لإكمال التسجيل' },
  welcome: { step: 3, title: 'حسابك جاهز', lead: 'خطوة 3 من 3: كارت الطالب الخاص بك' },
}
const STEP_INK = ['bg-brand-600', 'bg-brand-600', 'bg-emerald-500']

const screenOf = (reg) => (reg.step === 1 ? 'account' : reg.step === 3 ? 'welcome' : reg.verifyingEmail ? 'verify' : 'enroll')

/** The three steps as bars; the lead under the heading says the same in words. */
function StepBars({ step }) {
  return (
    <div className="mb-5 flex items-center gap-2" aria-hidden="true">
      {STEP_INK.map((ink, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${step > i ? ink : 'bg-ink-200'}`} />)}
    </div>
  )
}

export default function Register() {
  usePageMeta({ title: 'إنشاء حساب جديد', path: '/register' })
  const reg = useRegisterForm()

  // Already signed in (and not because they just signed up here): a student who came from a course is sent
  // through "join" instead, which adds that teacher and course to the account they have.
  if (reg.user && !reg.done) {
    if (reg.user.role === 'STUDENT' && reg.fixedSlug && reg.linkedCourse)
      return <JoinWithCourse slug={reg.fixedSlug} courseId={reg.linkedCourse} />
    return <Navigate to="/app" replace />
  }

  const screen = screenOf(reg)
  const { step, title, lead } = SCREENS[screen]

  return (
    <AuthShell title={title} lead={lead} focusKey={screen} aside={registerAside(reg.teacher?.name)} top={<StepBars step={step} />}
      footer={step !== 3 && (
        <p className="mt-8 text-center text-sm text-ink-600">
          عندك حساب قبل كده؟ <Link to={reg.loginHref} className="font-bold text-brand-700 hover:text-brand-900">سجّل دخولك</Link>
          {reg.form.courseId ? ' والكورس هيتضاف لحسابك.' : ''}
        </p>
      )}>
      {step < 3 && reg.teacher && <ChoiceSummary teacher={reg.teacher} course={reg.chosen} grade={reg.form.grade} plan={reg.plan} />}

      {screen === 'account' && <AccountStep reg={reg} />}
      {screen === 'enroll' && <EnrollStep reg={reg} />}
      {screen === 'verify' && (
        <EmailCodeEntry fixedEmail={reg.form.email.trim()} purpose="REGISTER" onVerified={(data) => reg.submit(null, data.verificationToken)}
          onBusyChange={reg.setSaving} onCancel={reg.cancelVerification} />
      )}
      {screen === 'welcome' && reg.done && <WelcomeStep done={reg.done} pass={reg.pass} qr={reg.qr} email={reg.emailMode ? reg.form.email.trim() : ''} />}
    </AuthShell>
  )
}
