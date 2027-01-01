import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock3, XCircle, GraduationCap } from 'lucide-react'
import api from '../lib/api'
import { Skeleton, Spinner } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { fmtMoney } from '../lib/format'
import { apiErrorMessage } from '../lib/apiError'

function Outcome({ icon, title, children, action }) {
  return (
    <div className="card mx-auto max-w-lg px-6 py-12 text-center">
      <div className="mb-4 flex justify-center">{icon}</div>
      <h2 className="font-display text-xl font-extrabold text-ink-900">{title}</h2>
      {children && <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

const POLLS = 12
const BACK_TO_COURSES = <Link to="/app/courses" className="btn-primary">العودة للكورسات</Link>

/** Where Paymob's Unified Checkout sends the browser back after a real-gateway payment. The
 *  actual confirmation happens server-side via the HMAC-verified webhook, which may land a few
 *  seconds after this redirect — so this page polls the order briefly instead of trusting the
 *  redirect alone. */
export default function PaymentReturn() {
  return (
    <>
      <PageHero title="نتيجة الدفع" description="بنتأكد من بوابة الدفع إن العملية تمت." group="money" />
      <PaymentOutcome />
    </>
  )
}

function PaymentOutcome() {
  const [params] = useSearchParams()
  const reference = params.get('ref')
  const [order, setOrder] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!reference) { setError('رابط غير صالح'); return }
    let alive = true
    const poll = async () => {
      try {
        const { data } = await api.get(`/checkout/orders/${reference}`)
        if (!alive) return
        setOrder(data)
        if (data.status === 'PENDING' && attempts < POLLS) {
          setTimeout(() => alive && setAttempts((a) => a + 1), 2500)
        }
      } catch (e) { if (alive) setError(apiErrorMessage(e, 'تعذّر تحميل حالة الطلب')) }
    }
    poll()
    return () => { alive = false }
  }, [reference, attempts])

  if (error) return <div role="alert"><Outcome icon={<XCircle className="text-rose-600" size={48} aria-hidden="true" />} title={error} action={BACK_TO_COURSES} /></div>
  if (!order) return <Skeleton className="mx-auto h-64 w-full max-w-lg" />

  if (order.status === 'PAID') {
    return (
      <Outcome icon={<CheckCircle2 className="text-emerald-600" size={56} aria-hidden="true" />} title="تم الدفع بنجاح"
        action={<Link to={`/app/courses/${order.courseId}`} className="btn-primary"><GraduationCap size={17} aria-hidden="true" />الذهاب إلى الكورس</Link>}>
        تم تفعيل اشتراكك في "{order.courseTitle}" بمبلغ {fmtMoney(order.amount)}.
      </Outcome>
    )
  }
  if (order.status === 'PENDING' && attempts >= POLLS) {
    return (
      <div role="status">
        <Outcome icon={<Clock3 className="text-amber-600" size={48} aria-hidden="true" />} title="لسه التأكيد ما وصلش"
          action={<div className="flex flex-wrap justify-center gap-2"><button type="button" className="btn-primary" onClick={() => setAttempts(0)}>شوف تاني</button><Link to="/app/courses" className="btn-ghost">العودة للكورسات</Link></div>}>
          لو الفلوس اتخصمت، الكورس هيتفتحلك لوحده أول ما البنك يأكد. تقدر تقفل الصفحة، وما تدفعش مرة تانية.
        </Outcome>
      </div>
    )
  }
  if (order.status === 'PENDING') {
    return (
      <div role="status">
        <Outcome icon={<Spinner className="h-10 w-10" />} title="جارٍ تأكيد الدفع...">
          قد يستغرق تأكيد العملية من بوابة الدفع بضع ثوانٍ. لا تُغلق هذه الصفحة.
        </Outcome>
      </div>
    )
  }
  return (
    <Outcome icon={<XCircle className="text-rose-600" size={48} aria-hidden="true" />} title="لم تكتمل عملية الدفع" action={BACK_TO_COURSES}>
      {order.status === 'EXPIRED' ? 'وقت الدفع على الطلب ده خلص.' : 'العملية ما تمتش.'} لو الفلوس ما اتخصمتش، جرّب تاني من صفحة الكورسات.
    </Outcome>
  )
}
