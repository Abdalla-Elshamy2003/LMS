import { useState } from 'react'
import { Copy, KeyRound, Smartphone, Wallet } from 'lucide-react'
import { Modal } from '../../components/ui'
import { fmtMoney } from '../../lib/format'
import { monthsLabel, planLabel } from '../../lib/subscriptions'
import PaymentIcon, { METHOD_META } from '../../components/payments/PaymentIcon'
import { priceOf } from './CatalogCourseCard'

const TRANSFER_CHANNELS = [
  { key: 'ip', field: 'instapayNumber', label: 'إنستاباي', icon: Smartphone },
  { key: 'vf', field: 'vodafoneCashNumber', label: 'فودافون كاش', icon: Wallet },
]

function CopyRow({ label, icon: Icon, value, copied, onCopy }) {
  return (
    <button type="button" onClick={onCopy} aria-label={`انسخ رقم ${label}`}
      className="flex min-h-[52px] w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-ink-200 bg-ink-50 p-3.5 text-start transition hover:border-brand-300">
      <span className="flex items-center gap-2 text-sm font-semibold text-ink-900"><Icon size={17} aria-hidden="true" /> {label}</span>
      <span className="flex items-center gap-2 text-sm text-ink-900">
        <bdi dir="ltr" className="font-mono">{value}</bdi> <Copy size={14} aria-hidden="true" />
        <span aria-live="polite" className="text-xs font-semibold text-emerald-700">{copied ? 'تم النسخ' : ''}</span>
      </span>
    </button>
  )
}

/** How to pay for a pending course or plan: through the platform when it is set up, otherwise the teacher's numbers. */
export default function PayModal({ course, plan, payment, teacher, platform, onPayNow, onClose, onHaveCode }) {
  const viaPlatform = platform?.length > 0 && plan
  const [copied, setCopied] = useState('')
  const copy = (text, key) => navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1500) })
  const codeButton = (className, label) => (
    <button type="button" onClick={onHaveCode} className={className}><KeyRound size={15} aria-hidden="true" /> {label}</button>
  )
  return (
    <Modal open onClose={onClose} icon={Wallet} title={plan ? 'طلب الاشتراك اتبعت — فاضل الدفع' : 'الكورس اتضاف لحسابك — فاضل الدفع'}
      footer={viaPlatform ? (
        <>
          <button type="button" onClick={() => onPayNow(plan)} className="btn-primary"><Wallet size={16} aria-hidden="true" /> ادفع دلوقتي</button>
          {codeButton('btn-ghost', 'معايا كود اشتراك')}
        </>
      ) : (
        <>
          {codeButton('btn-primary', 'معايا الكود')}
          <button type="button" onClick={onClose} className="btn-ghost">بعدين</button>
        </>
      )}>
      <div className="space-y-4">
        <div className="rounded-xl bg-brand-50 p-4">
          <p className="font-bold text-ink-900">{plan ? `اشتراك ${planLabel(plan)}` : course.title}</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-brand-700">{plan ? (plan.finalPrice != null ? fmtMoney(plan.finalPrice) : 'السعر عند المدرس') : fmtMoney(priceOf(course))}</p>
          {plan && <p className="mt-1 text-xs leading-6 text-ink-600">لمدة {monthsLabel(plan.months)} — بيفتحلك كل كورسات السنة{course ? `، ومنها «${course.title}»` : ''}، واللي المدرس هينزّله بعدين كمان.</p>}
        </div>
        {viaPlatform ? (
          <>
            {plan.paymentStatus === 'REJECTED' && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-semibold leading-6 text-rose-700">الدفع اللي فات ما اتأكدش: {plan.paymentNote}</p>}
            <div>
              <p className="text-sm font-semibold text-ink-800">ادفع من «مدفوعاتي» بالطريقة اللي تريحك:</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {platform.map((m) => (
                  <li key={m.code} className="flex items-center gap-1.5 rounded-full bg-ink-100 py-1 pe-3 ps-1 text-xs font-semibold text-ink-700">
                    <PaymentIcon code={m.code} size={22} /> {METHOD_META[m.code]?.label || m.name}{Number(m.feePercent) > 0 ? ` (+${Number(m.feePercent).toLocaleString('ar-EG')}٪)` : ''}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs leading-6 text-ink-600">بتختار المدة وطريقة الدفع وبتطلعلك فاتورة برقم — بكود فوري تدفع بيه في أي فرع، أو برقم التحويل.</p>
            </div>
          </>
        ) : (
          <>
            {payment ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-ink-800">حوّل المبلغ على:</p>
                {TRANSFER_CHANNELS.filter((ch) => payment[ch.field]).map((ch) => (
                  <CopyRow key={ch.key} label={ch.label} icon={ch.icon} value={payment[ch.field]} copied={copied === ch.key} onCopy={() => copy(payment[ch.field], ch.key)} />
                ))}
                {payment.note && <p className="text-xs leading-6 text-ink-600">{payment.note}</p>}
              </div>
            ) : (
              <p className="rounded-xl bg-ink-50 p-4 text-sm leading-7 text-ink-700">
                {teacher ? `${teacher.name} لسه ما حددش طريقة دفع هنا.` : 'المدرس لسه ما حددش طريقة دفع هنا.'} تواصل معاه عشان تدفع ويبعتلك كود الاشتراك.
              </p>
            )}
            <ol className="list-inside list-decimal space-y-1.5 text-sm leading-6 text-ink-700">
              <li>حوّل المبلغ وابعت صورة الإيصال للمدرس.</li>
              <li>المدرس هيبعتلك <b>كود اشتراك</b> — اكتبه هنا و{plan ? 'الاشتراك يبدأ' : 'الكورس يتفتح'} على طول.</li>
              <li>أو المدرس يفعّله من عنده، ويوصلك إشعار.</li>
            </ol>
          </>
        )}
      </div>
    </Modal>
  )
}
