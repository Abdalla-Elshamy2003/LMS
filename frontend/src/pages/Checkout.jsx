import { useRef, useState } from 'react'
import { useParams, Link, useLocation } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/apiError'
import { usePageMeta } from '../lib/seo'
import { loginPath } from '../lib/returnTo'
import { useResource } from '../hooks/useResource'
import { Skeleton } from '../components/ui'
import BoardNotice from '../components/BoardNotice'
import LoadProblem from '../features/marketing/LoadProblem'
import EmailCodeEntry from '../components/EmailCodeEntry'
import CheckoutShell, { FormSheet } from '../features/checkout/CheckoutShell'
import CourseSummary from '../features/checkout/CourseSummary'
import TransferNumbers, { hasTransferNumbers } from '../features/checkout/TransferNumbers'
import { AccountFields, CodeField, FormError, SubmitButton } from '../features/checkout/FormParts'
import { EMPTY_ACCOUNT, SIGN_IN_FAILED, accountProblem, useEmailCodeMode } from '../features/checkout/checkoutHooks'

const NO_CODE = 'اكتب كود الاشتراك اللي استلمته من المستر بعد التحويل'

/**
 * No live payment gateway: the teacher confirms InstaPay/Vodafone Cash transfers manually and hands the student
 * a one-time code. This page shows where to send the money, then lets the visitor create their account and
 * unlock the course by entering that code.
 */
export default function Checkout() {
  const { courseId } = useParams()
  const location = useLocation()
  const { user, loginWithToken, switchTeacher } = useAuth()
  // A signed-in student buying from a teacher — theirs or a new one — only needs the code: the same account
  // joins that teacher if it has to.
  const asStudent = user?.role === 'STUDENT'
  const { data: course, error: loadError, status, reload } = useResource(`/public/courses/${courseId}`)
  const emailMode = useEmailCodeMode()
  const [form, setForm] = useState(EMPTY_ACCOUNT)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const created = useRef(null)
  const [verifyingEmail, setVerifyingEmail] = useState(false)
  usePageMeta({ title: course ? `الاشتراك في ${course.title}` : 'الاشتراك في كورس', path: `/checkout/${courseId}`, noindex: true })

  if (loadError && !course) {
    return <LoadProblem missing={status === 404} title="الكورس ده مش متاح" hint="ممكن يكون اتقفل أو الرابط قديم. اسأل المستر على الرابط الجديد." onRetry={reload} />
  }
  if (user && !asStudent && !done) {
    return (
      <BoardNotice title="الصفحة دي للطلاب بس" text={`إنت داخل بحساب ${user.roleArabic || user.fullName}. عشان تشترك في كورس، سجّل خروج وادخل بحساب طالب.`}>
        <Link to="/app" className="btn-primary">ارجع للوحتك</Link>
      </BoardNotice>
    )
  }
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e, emailVerificationToken) => {
    e?.preventDefault()
    const problem = accountProblem(form, emailMode) || (!form.code.trim() && NO_CODE)
    if (problem) return setError(problem)
    if (emailMode && !emailVerificationToken && !created.current) { setError(''); setVerifyingEmail(true); return }
    setSaving(true); setError('')
    try {
      // The code is used up by the first success: a failed sign-in after it retries the sign-in alone.
      if (!created.current) created.current = (await api.post('/public/redeem-code', {
        code: form.code.trim(), fullName: form.fullName.trim(), email: form.email.trim(), password: emailMode ? null : form.password,
        emailVerificationToken,
        phone: form.phone.trim(), grade: form.grade || null,
      })).data
      // Marked done before the session exists, so the page shows the result and not the signed-in form.
      setDone(created.current)
      await loginWithToken(created.current.accessToken)
    } catch (err) {
      setDone(null)
      setVerifyingEmail(false)
      setError(created.current ? SIGN_IN_FAILED : apiErrorMessage(err, 'تعذّر إتمام العملية، حاول مرة أخرى'))
    } finally {
      setSaving(false)
    }
  }

  const redeemWithAccount = async (e) => {
    e.preventDefault()
    if (!form.code.trim()) return setError(NO_CODE)
    setSaving(true); setError('')
    try {
      const { data } = await api.post('/courses/redeem-code', { code: form.code.trim() })
      if (data?.switchTo) return await switchTeacher(data.switchTo, '/app/courses')
      window.location.href = '/app/courses'
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر تفعيل الكود، راجعه وجرّب تاني'))
      setSaving(false)
    }
  }

  if (!course) {
    return (
      <CheckoutShell title="فعّل اشتراكك" summary={<Skeleton className="h-72 w-full rounded-2xl" />}>
        <div role="status" aria-label="جارٍ التحميل"><Skeleton className="h-96 w-full rounded-2xl" /></div>
      </CheckoutShell>
    )
  }

  const payment = course.payment || {}
  const summary = (
    <>
      <CourseSummary course={course} />
      {!done && (hasTransferNumbers(payment) ? (
        <TransferNumbers title="حوّل المبلغ على" payment={payment} note={payment.note}>
          بعد التحويل، ابعت صورة الإيصال للمستر واستنى منه <b>كود الاشتراك</b> — اكتبه في الفورم عشان يتفتحلك الكورس فوراً.
        </TransferNumbers>
      ) : (
        <p className="ghost-cell p-5 text-sm leading-relaxed">محدّدش المستر طريقة دفع لسه — تواصل معاه مباشرة عشان يديك كود الاشتراك.</p>
      ))}
    </>
  )

  return (
    <CheckoutShell title="فعّل اشتراكك" summary={summary}>
      {done ? (
        <FormSheet className="text-center" role="status">
          <CheckCircle2 size={52} className="mx-auto text-emerald-600" aria-hidden="true" />
          <h2 className="text-2xl font-bold text-ink-900">{done.message}</h2>
          <p className="text-ink-600">تقدر تبدأ المذاكرة دلوقتي — كورساتك في لوحتك.</p>
          <Link to="/app" className="btn-primary btn-lg w-full">الذهاب إلى منصتي <ArrowLeft size={16} aria-hidden="true" /></Link>
        </FormSheet>
      ) : asStudent ? (
        <FormSheet as="form" onSubmit={redeemWithAccount} noValidate>
          <h2 className="text-xl font-bold text-ink-900">فعّل الكورس بحسابك</h2>
          <p className="text-sm leading-relaxed text-ink-600">
            إنت داخل بحساب <b className="text-ink-900">{user.fullName}</b>. بعد ما تحوّل للمستر ويبعتلك الكود، اكتبه هنا.
            لو المستر ده جديد عليك، هتنضم له بنفس حسابك — ويظهر عندك في «مدرسيني».
          </p>
          <CodeField label="كود الاشتراك" placeholder="XXXX-XXXX" value={form.code} onChange={set('code')} autoFocus />
          <FormError message={error} />
          <SubmitButton pending={saving}>تفعيل الكورس</SubmitButton>
        </FormSheet>
      ) : verifyingEmail ? (
        <FormSheet>
          <EmailCodeEntry purpose="REGISTER" fixedEmail={form.email.trim()}
            onVerified={(data) => submit(null, data.verificationToken)} onBusyChange={setSaving}
            onCancel={() => setVerifyingEmail(false)} />
          <FormError message={error} />
        </FormSheet>
      ) : (
        <FormSheet as="form" onSubmit={submit} noValidate>
          <h2 className="text-xl font-bold text-ink-900">أنشئ حسابك وفعّل الكود</h2>
          <AccountFields form={form} set={set} emailMode={emailMode} gradePlaceholder="مثال: الصف الثالث الثانوي" />
          <CodeField label="كود الاشتراك" hint="استلمته من المستر بعد ما أكّد التحويل." placeholder="XXXX-XXXX" value={form.code} onChange={set('code')} />
          <FormError message={error} />
          <SubmitButton pending={saving}>تفعيل الاشتراك</SubmitButton>
        </FormSheet>
      )}
      {!done && !asStudent && (
        <p className="mt-5 text-center text-sm text-ink-600">
          لديك حساب بالفعل؟ <Link to={loginPath(location)} className="font-semibold text-brand-700 underline">سجّل الدخول</Link> وهترجع هنا تكتب الكود.
        </p>
      )}
    </CheckoutShell>
  )
}
