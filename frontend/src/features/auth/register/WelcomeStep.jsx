import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Copy, Download, Smartphone, Wallet } from 'lucide-react'
import Pinned from '../../../components/board/Pinned'
import PaymentIcon, { METHOD_META } from '../../../components/payments/PaymentIcon'
import { planLabel, planPrice } from '../../../lib/subscriptions'
import { usePlatformMethods } from '../../payments/usePlatformMethods'
import { FormAlert } from '../fields'
import { priceOf } from './registerRules'

const TEACHER_NUMBERS = [
  { key: 'instapayNumber', label: 'إنستاباي', icon: Smartphone },
  { key: 'vodafoneCashNumber', label: 'فودافون كاش', icon: Wallet },
]

/**
 * Step 3: the account exists. `email` is given only when this deployment sends email, so nobody waits for a message
 * that never left. What is left to pay (if anything), then the gate pass the student shows at the door.
 */
export default function WelcomeStep({ done, pass, qr, email }) {
  const { course, teacher, plan } = done
  const paid = Boolean(course && priceOf(course) > 0)
  return (
    <div className="mt-6 space-y-6">
      <FormAlert tone="success" icon={CheckCircle2} role="status" title="تم إنشاء حسابك بنجاح">
        {course && (paid ? `طلب اشتراك ${plan ? planLabel(plan) : 'السنة'} اتبعت ومستني الدفع.` : `«${course.title}» اتفتحلك.`)}
      </FormAlert>

      {paid && <PaymentDue teacher={teacher} plan={plan} />}

      <Pinned magnet="mint" className="p-5 pt-7 text-center">
        {qr
          ? <img src={qr} alt="كود الدخول الخاص بك" width="220" height="220" className="mx-auto w-full max-w-[220px]" />
          : <p className="py-10 text-sm text-ink-600">هتلاقي الكود في صفحة ملفك الشخصي.</p>}
        {pass && <p className="mt-3 text-sm font-bold text-ink-900">{pass.fullName} · <bdi dir="ltr">{pass.code}</bdi></p>}
        <p className="mt-3 text-xs leading-6 text-ink-600">
          ده كود الدخول بتاعك، بيتعمله سكان في الحصة عند أي مدرس من مدرسينك. هتلاقيه دايماً في <b>ملفك الشخصي</b>
          {email && <>، وهيوصلك كمان على <bdi dir="ltr" className="break-all font-bold">{email}</bdi></>}.
        </p>
      </Pinned>

      <div className="flex flex-wrap justify-center gap-2">
        {qr && <a href={qr} download={`gate-pass-${pass?.code || 'manarah'}.png`} className="btn-soft"><Download size={16} aria-hidden="true" />تحميل الكود</a>}
        {course && !paid
          ? <Link to={`/app/courses/${course.id}`} className="btn-primary">ادخل على الكورس <ArrowLeft size={17} aria-hidden="true" /></Link>
          : <Link to={course ? `/app/courses?focus=${course.id}` : '/app'} className="btn-primary">روح لكورساتك <ArrowLeft size={17} aria-hidden="true" /></Link>}
      </div>
    </div>
  )
}

/** How to pay for the year's subscription: through the platform when it takes payments, else to the teacher's numbers. */
function PaymentDue({ teacher, plan }) {
  const platform = usePlatformMethods()
  const numbers = TEACHER_NUMBERS.filter((n) => teacher?.[n.key])
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <h2 className="text-sm font-bold text-amber-900">فاضل الدفع: {plan ? planPrice(plan) : 'تواصل مع المدرس للسعر'}</h2>
      {platform?.length > 0 ? (
        <div className="mt-3 space-y-2">
          <ul className="flex flex-wrap gap-2">
            {platform.map((m) => (
              <li key={m.code} className="flex items-center gap-1.5 rounded-full bg-white py-1 pe-3 ps-1 text-xs font-semibold text-ink-800">
                <PaymentIcon code={m.code} size={24} /> {METHOD_META[m.code]?.label || m.name}{Number(m.feePercent) > 0 ? ` (+${Number(m.feePercent).toLocaleString('ar-EG')}٪)` : ''}
              </li>
            ))}
          </ul>
          <p className="text-xs leading-6 text-amber-900">ادخل «مدفوعاتي» من القائمة، اختار المدة وطريقة الدفع وهتطلعلك فاتورة بالمبلغ: كود فوري تدفع بيه في أي فرع، أو رقم فودافون كاش / إنستاباي تحوّل عليه وتبعت السكرين. اشتراكك يبدأ أول ما الدفع يتأكد.</p>
        </div>
      ) : numbers.length > 0 ? (
        <div className="mt-3 space-y-2">
          {numbers.map((n) => <CopyNumber key={n.key} label={n.label} icon={n.icon} value={teacher[n.key]} />)}
        </div>
      ) : (
        <p className="mt-2 text-xs leading-6 text-amber-900">تواصل مع المدرس عشان تعرف تدفع إزاي.</p>
      )}
      <p className="mt-3 text-xs leading-6 text-amber-900">بعد التحويل المدرس هيبعتلك كود تكتبه في لوحتك، أو يفعّل اشتراكك من عنده، وكل كورسات السنة تتفتح على طول. تاريخ بداية ونهاية الاشتراك هتلاقيه في ملفك الشخصي.</p>
    </section>
  )
}

function CopyNumber({ label, icon: Icon, value }) {
  const [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })
  return (
    <button type="button" onClick={copy} aria-label={`انسخ رقم ${label}`}
      className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-3 py-2 text-start transition hover:border-amber-400">
      <span className="flex items-center gap-2 text-sm font-bold text-ink-900"><Icon size={16} aria-hidden="true" /> {label}</span>
      <span className="flex items-center gap-2 text-sm text-ink-800">
        <bdi dir="ltr" className="font-mono">{value}</bdi> <Copy size={14} aria-hidden="true" />
        <span role="status" className="text-xs font-semibold text-emerald-700">{copied ? 'تم النسخ' : ''}</span>
      </span>
    </button>
  )
}
