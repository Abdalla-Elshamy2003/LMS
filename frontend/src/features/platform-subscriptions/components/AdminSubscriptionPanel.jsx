import { ArrowUpCircle, Building2, Lock, PauseCircle, Receipt, UserRound } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { planByKey } from '../plans'
import { fmtBytes } from '../subscription'
import { UNAVAILABLE } from '../applications'
import { ADMIN_SUBSCRIPTION_CAPABILITIES, ownerType } from '../adminSubscriptions'
import { Field, StatusChip } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import { PaymentChip, UsagePair } from './AdminSubscriptionsTable'

const date = (iso) => (iso ? fmtDate(iso) : null)

/**
 * The selected subscription: owner, plan, status, dates, usage and the latest payment, plus the three admin actions
 * from the design. Every action stays disabled while ADMIN_SUBSCRIPTION_CAPABILITIES says so; none has a handler.
 */
export default function AdminSubscriptionPanel({ row }) {
  const { canRecordRenewal, canChangePlan, canPause, reason } = ADMIN_SUBSCRIPTION_CAPABILITIES
  const plan = planByKey(row?.planKey)
  const owner = ownerType(row?.ownerType)
  const storage = row?.usage?.storageBytes
  return (
    <aside className="card p-5" aria-label="تفاصيل الاشتراك">
      {row ? (
        <>
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white">
              {owner?.key === 'TEACHER' ? <UserRound size={20} aria-hidden="true" /> : <Building2 size={20} aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <h3 className="font-black text-ink-800">{row.ownerName || UNAVAILABLE}</h3>
              <p className="text-xs text-ink-400">{owner?.label || UNAVAILABLE}{owner && <> · <span dir="ltr">{owner.key}</span></>}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {plan ? <StatusChip tone="brand"><span dir="ltr">{plan.name}</span></StatusChip> : <StatusChip>الخطة {UNAVAILABLE}</StatusChip>}
            <SubscriptionStatusBadge status={row.status} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <Field label="بداية الاشتراك" value={date(row.startedAt)} />
            <Field label="نهاية الفترة الحالية" value={date(row.currentPeriodEnd)} />
            <Field label="التجديد القادم" value={date(row.nextRenewalDate)} />
            <div><p className="text-xs text-ink-400">آخر دفعة</p><p className="mt-0.5"><PaymentChip state={row.paymentState} /></p></div>
            <div><p className="text-xs text-ink-400">المدرسين</p><p className="mt-0.5 text-sm font-bold text-ink-800"><UsagePair pair={row.usage?.teacherSeats} /></p></div>
            <div><p className="text-xs text-ink-400">الطلاب النشطين</p><p className="mt-0.5 text-sm font-bold text-ink-800"><UsagePair pair={row.usage?.activeStudents} /></p></div>
            <div className="col-span-2">
              <Field label="المساحة" ltr value={fmtBytes(storage?.used) && fmtBytes(storage?.limit) ? `${fmtBytes(storage.used)} / ${fmtBytes(storage.limit)}` : null} />
            </div>
          </div>
        </>
      ) : (
        <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">اختر اشتراكاً من الجدول لعرض تفاصيله.</p>
      )}

      <div className="mt-5 space-y-2">
        <button type="button" className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50" disabled={!canRecordRenewal} title={reason}>
          <Receipt size={16} aria-hidden="true" /> تسجيل دفعة تجديد
        </button>
        <button type="button" className="btn-soft w-full disabled:cursor-not-allowed disabled:opacity-50" disabled={!canChangePlan} title={reason}>
          <ArrowUpCircle size={16} aria-hidden="true" /> تغيير الخطة
        </button>
        <button type="button" className="btn-ghost w-full disabled:cursor-not-allowed disabled:opacity-50" disabled={!canPause} title={reason}>
          <PauseCircle size={16} aria-hidden="true" /> إيقاف مؤقت
        </button>
        <p className="flex items-start gap-1.5 pt-1 text-xs text-ink-400"><Lock size={12} className="mt-0.5 shrink-0" aria-hidden="true" /> {reason}</p>
      </div>
    </aside>
  )
}
