import { useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Layers } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/apiError'
import { usePageMeta } from '../lib/seo'
import { loginPath } from '../lib/returnTo'
import { useResource } from '../hooks/useResource'
import { EmptyState, Skeleton } from '../components/ui'
import EmailCodeEntry from '../components/EmailCodeEntry'
import LoadProblem from '../features/marketing/LoadProblem'
import MarketingPage from '../features/marketing/MarketingPage'
import CheckoutShell, { FormSheet } from '../features/checkout/CheckoutShell'
import PackageSummary from '../features/checkout/PackageSummary'
import TransferNumbers, { hasTransferNumbers } from '../features/checkout/TransferNumbers'
import { AccountFields, CodeField, FormError, SubmitButton } from '../features/checkout/FormParts'
import { EMPTY_ACCOUNT, SIGN_IN_FAILED, accountProblem, useEmailCodeMode } from '../features/checkout/checkoutHooks'

const TITLE = 'اشتراك في باقة'

/**
 * Buying a whole teacher package. Same manual flow as a course: send the package price to head office's numbers,
 * receive a one-time package code, type it here. A signed-in student only needs the code; a visitor creates their
 * account in the same step. Either way every teacher in the package opens in "باقتي".
 */
export default function PackageCheckout() {
  const { slug } = useParams()
  const location = useLocation()
  const { user, loginWithToken } = useAuth()
  const { data: pkg, error: loadError, status, reload } = useResource(`/public/bundles/${slug}`)
  const emailMode = useEmailCodeMode()
  const [form, setForm] = useState(EMPTY_ACCOUNT)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const created = useRef(null)
  const [verifyingEmail, setVerifyingEmail] = useState(false)
  usePageMeta({ title: pkg ? `الاشتراك في ${pkg.name}` : TITLE, path: `/packages/${slug}/checkout`, noindex: true })

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const asStudent = user?.role === 'STUDENT'

  const submit = async (e, emailVerificationToken) => {
    e?.preventDefault()
    const code = form.code.trim()
    if (!code) return setError('اكتب كود الباقة اللي استلمته بعد التحويل')
    if (!asStudent) {
      const problem = accountProblem(form, emailMode)
      if (problem) return setError(problem)
      if (emailMode && !emailVerificationToken && !created.current) { setError(''); setVerifyingEmail(true); return }
    }
    setSaving(true); setError('')
    try {
      if (asStudent) {
        await api.post('/courses/redeem-code', { code })
      } else {
        // The code is used up by the first success: a failed sign-in after it retries the sign-in alone.
        if (!created.current) created.current = (await api.post('/public/redeem-code', { code, fullName: form.fullName.trim(), email: form.email.trim(),
          password: emailMode ? null : form.password, emailVerificationToken, phone: form.phone.trim(), grade: form.grade || null })).data.accessToken
        await loginWithToken(created.current)
      }
      window.location.href = '/app/my-package'
    } catch (err) {
      setVerifyingEmail(false)
      setError(created.current ? SIGN_IN_FAILED : apiErrorMessage(err, 'تعذّر تفعيل الباقة، راجع الكود وجرّب تاني'))
      setSaving(false)
    }
  }

  if (loadError && !pkg && status !== 404) return <LoadProblem onRetry={reload} />
  if (loadError && !pkg) {
    return (
      <MarketingPage>
        <div className="grid min-h-[70vh] place-items-center px-5 pt-24">
          <EmptyState icon={Layers} title="الباقة دي مش متاحة دلوقتي." action={<Link to="/#packages" className="btn-primary">شوف الباقات</Link>} />
        </div>
      </MarketingPage>
    )
  }
  if (!pkg) {
    return (
      <CheckoutShell title={TITLE} summary={<Skeleton className="h-80 w-full rounded-3xl" />}>
        <div role="status" aria-label="جارٍ التحميل"><Skeleton className="h-96 w-full rounded-2xl" /></div>
      </CheckoutShell>
    )
  }

  const price = Number(pkg.price || 0)
  const payment = pkg.payment || {}
  const summary = (
    <>
      <PackageSummary pkg={pkg} />
      {price > 0 && (hasTransferNumbers(payment) ? (
        <TransferNumbers title="حوّل سعر الباقة على" payment={payment} note={payment.paymentNote}>
          بعد التحويل ابعت صورة الإيصال للإدارة، وهيوصلك <b>كود الباقة</b> — اكتبه هنا والباقة كلها تتفتح.
        </TransferNumbers>
      ) : (
        <p className="ghost-cell p-5 text-sm leading-relaxed">طرق الدفع للباقة هتتحدد قريباً — تواصل مع الإدارة عشان تاخد كود الباقة.</p>
      ))}
    </>
  )

  return (
    <CheckoutShell title={TITLE} summary={summary}>
      {user && !asStudent ? (
        <FormSheet className="text-center text-ink-700">الاشتراك في الباقات للطلاب. إنت داخل بحساب {user.roleArabic}.</FormSheet>
      ) : verifyingEmail ? (
        <FormSheet>
          <EmailCodeEntry purpose="REGISTER" fixedEmail={form.email.trim()}
            onVerified={(data) => submit(null, data.verificationToken)} onBusyChange={setSaving}
            onCancel={() => setVerifyingEmail(false)} />
          <FormError message={error} />
        </FormSheet>
      ) : (
        <FormSheet as="form" onSubmit={submit} noValidate>
          <h2 className="text-xl font-bold text-ink-900">{asStudent ? 'فعّل الباقة بحسابك' : 'أنشئ حسابك وفعّل الباقة'}</h2>
          {asStudent
            ? <p className="text-sm leading-relaxed text-ink-600">إنت داخل بحساب <b className="text-ink-900">{user.fullName}</b>. اكتب كود الباقة، وكل المدرسين هيتضافوا لـ«مدرسيني» وكل كورساتهم تتفتح.</p>
            : <AccountFields form={form} set={set} emailMode={emailMode} gradePlaceholder="مثال: الصف الأول الثانوي" />}
          <CodeField label="كود الباقة" placeholder="PKG-XXXX-XXXX" value={form.code} onChange={set('code')} />
          <FormError message={error} />
          <SubmitButton pending={saving} disabled={!(price > 0)}>تفعيل الباقة</SubmitButton>
          {!user && (
            <p className="text-center text-sm text-ink-600">
              عندك حساب على دروس؟ <Link to={loginPath(location)} className="font-semibold text-brand-700 underline">سجّل دخولك</Link> وارجع هنا — وحسابك نفسه هيتضافله كل المدرسين.
            </p>
          )}
        </FormSheet>
      )}
    </CheckoutShell>
  )
}
