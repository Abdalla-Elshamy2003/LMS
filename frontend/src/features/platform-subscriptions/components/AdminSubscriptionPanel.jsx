import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpDown, Building2, CheckCircle2, PauseCircle, PlayCircle, Receipt, UserRound, XCircle } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Modal } from '../../../components/ui'
import { ConfirmDialog, Notice, PendingButton } from '../../_shared'
import ReasonDialog from '../../payments/ReasonDialog'
import { fmtDate } from '../../../lib/format'
import { findPlan, fmtPlanMoney, plansFor } from '../plans'
import { fmtBytes } from '../subscription'
import { UNAVAILABLE } from '../applications'
import { ownerType } from '../adminSubscriptions'
import { Field, StatusChip } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import ConfirmTransferDialog from './ConfirmTransferDialog'
import PlanPicker, { AgreedPrice, planBody, planProblems } from './PlanPicker'
import { PaymentChip, UsagePair } from './AdminSubscriptionsTable'

const date = (iso) => (iso ? fmtDate(iso) : null)
const OWNER_REASON = { label: 'السبب (هيوصل للعميل)', missing: 'اكتب السبب عشان العميل يعرفه.' }

function ChangePlanDialog({ row, plans, pending, error, onConfirm, onClose }) {
  const offered = plansFor(plans, row.ownerType)
  const [choice, setChoice] = useState({ planKey: '', monthlyPrice: '' })
  const [problems, setProblems] = useState({})
  const submit = (e) => {
    e.preventDefault()
    const found = planProblems(offered, choice)
    setProblems(found)
    if (!Object.keys(found).length) onConfirm(planBody(offered, choice))
  }
  return (
    <Modal open onClose={onClose} dismissable={!pending} icon={ArrowUpDown} title={`غيّر خطة ${row.ownerName}`}
      footer={(
        <>
          <PendingButton form="change-plan-form" pending={pending}>غيّر الخطة دلوقتي</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id="change-plan-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm leading-6 text-ink-700">الحدود الجديدة هتشتغل فوراً، ومواعيد الاشتراك مش هتتغير. فاتورة التجديد الجاية هتبقى بسعر الخطة الجديدة.</p>
        <PlanPicker plans={offered} value={choice} problems={problems} onChange={(next) => { setChoice(next); setProblems({}) }} />
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}

/** The owner's own request to move plans, answered here: accepted for the next renewal, or refused with a reason. */
function PlanRequest({ change, plans, onApprove, onReject }) {
  const target = findPlan(plans, change.targetPlanKey)
  return (
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-bold">{change.state === 'PENDING' ? 'طالب ينقل لخطة' : 'هينقل مع التجديد الجاي لخطة'} <bdi>{target?.name || change.targetPlanKey}</bdi></p>
      {change.note && <p className="mt-1 whitespace-pre-wrap break-words">{change.note}</p>}
      {change.state === 'PENDING' && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary btn-sm" onClick={onApprove}><CheckCircle2 size={14} aria-hidden="true" /> اقبل</button>
          <button type="button" className="btn-ghost btn-sm" onClick={onReject}><XCircle size={14} aria-hidden="true" /> ارفض</button>
        </div>
      )}
    </div>
  )
}

/** The selected subscription: its plan, dates and usage, and what an administrator can do about it. */
export default function AdminSubscriptionPanel({ row, plans = [], onChanged }) {
  const [dialog, setDialog] = useState('')
  const [price, setPrice] = useState('')
  const act = useAction((send) => send(), { onSuccess: () => setDialog('') })
  const open = (name) => { act.clearError(); setPrice(''); setDialog(name) }
  const run = (send, message) => act.run(async () => { const r = await send(); onChanged(message); return r })
  if (!row) return <aside id="subscription-details" className="card p-5 sm:p-6"><p className="rounded-xl bg-ink-50 p-4 text-center text-sm text-ink-600">اختار اشتراك من الجدول عشان تشوف تفاصيله.</p></aside>

  const plan = findPlan(plans, row.planKey)
  const owner = ownerType(row.ownerType)
  const storage = row.usage?.storageBytes
  const base = `/admin/platform-subscriptions/${row.id}`
  const change = row.planChange
  const changeBase = change && `/admin/platform-plan-change-requests/${change.id}`
  const quoted = change && findPlan(plans, change.targetPlanKey)?.custom
  const shared = { pending: act.pending, error: act.error, onClose: () => setDialog('') }
  return (
    <aside id="subscription-details" className="card p-5 sm:p-6" aria-label="تفاصيل الاشتراك">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
          {row.ownerType === 'TEACHER' ? <UserRound size={20} aria-hidden="true" /> : <Building2 size={20} aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <h3 className="font-display font-bold text-ink-900">{row.ownerName || UNAVAILABLE}</h3>
          <p className="text-xs text-ink-500">{owner?.label || UNAVAILABLE}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusChip tone="brand"><bdi>{plan?.name || row.planKey}</bdi></StatusChip>
        <SubscriptionStatusBadge status={row.status} />
      </div>
      {row.pauseReason && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-900">سبب الإيقاف: {row.pauseReason}</p>}
      {change && <PlanRequest change={change} plans={plans} onApprove={() => open('approve')} onReject={() => open('refuse')} />}
      <div className="mt-4 grid grid-cols-2 gap-4">
        <Field label="بدأ" value={date(row.startedAt)} />
        <Field label="مدفوع لحد" value={date(row.currentPeriodEnd)} />
        <Field label="الإيجار الشهري" value={row.monthlyFee != null && fmtPlanMoney(row.monthlyFee)} />
        <div><p className="text-xs text-ink-500">آخر دفعة</p><p className="mt-0.5"><PaymentChip state={row.paymentState} /></p></div>
        <div><p className="text-xs text-ink-500">المدرسين</p><p className="mt-0.5 text-sm font-bold text-ink-900"><UsagePair pair={row.usage?.teacherSeats} /></p></div>
        <div><p className="text-xs text-ink-500">الطلاب الشغالين</p><p className="mt-0.5 text-sm font-bold text-ink-900"><UsagePair pair={row.usage?.activeStudents} /></p></div>
        <div className="col-span-2"><p className="text-xs text-ink-500">المساحة</p><p className="mt-0.5 text-sm font-bold text-ink-900"><UsagePair pair={storage} format={fmtBytes} /></p></div>
      </div>

      <div className="mt-5 space-y-2 border-t border-ink-200 pt-5">
        {row.pendingInvoiceId
          ? <Link to="/app/control?tab=platform-billing" className="btn-primary w-full"><Receipt size={16} aria-hidden="true" /> راجع الدفعة اللي بعتها</Link>
          : row.upcomingInvoice
            ? <button type="button" className="btn-primary w-full" onClick={() => open('renew')}><Receipt size={16} aria-hidden="true" /> سجّل دفعة تجديد</button>
            : <p className="text-sm text-ink-600">حدد سعر الخطة الأول عشان تسجّل تجديد.</p>}
        <button type="button" className="btn-soft w-full" onClick={() => open('plan')}><ArrowUpDown size={16} aria-hidden="true" /> غيّر الخطة</button>
        {row.status === 'SUSPENDED'
          ? <button type="button" className="btn-ghost w-full" onClick={() => open('resume')}><PlayCircle size={16} aria-hidden="true" /> رجّع الاشتراك</button>
          : <button type="button" className="btn-ghost w-full" onClick={() => open('pause')}><PauseCircle size={16} aria-hidden="true" /> وقّف مؤقتاً</button>}
      </div>

      {dialog === 'renew' && (
        <ConfirmTransferDialog {...shared} title={`تجديد ${row.ownerName}`} required={row.upcomingInvoice.total} confirmLabel="سجّل وجدّد"
          effect="الاشتراك هيتجدد شهر، والعميل هيوصله إشعار." onConfirm={(body) => run(() => api.post(`${base}/renewal-payments`, body), 'الاشتراك اتجدد.')} />
      )}
      {dialog === 'plan' && <ChangePlanDialog {...shared} row={row} plans={plans} onConfirm={(body) => run(() => api.patch(`${base}/plan`, body), 'الخطة اتغيرت.')} />}
      {dialog === 'pause' && (
        <ReasonDialog {...shared} {...OWNER_REASON} title={`توقّف اشتراك ${row.ownerName}؟`} confirmLabel="وقّف الاشتراك" onConfirm={(reason) => run(() => api.post(`${base}/pause`, { reason }), 'الاشتراك اتوقف.')}>
          <p>تعديل الكورسات هيتقفل عند العميل. طلابه هيفضلوا شغالين عادي، ومدة الاشتراك مش بتقف.</p>
        </ReasonDialog>
      )}
      {dialog === 'resume' && (
        <ConfirmDialog {...shared} tone="brand" title={`ترجّع اشتراك ${row.ownerName}؟`} confirmLabel="رجّع الاشتراك" onConfirm={() => run(() => api.post(`${base}/resume`), 'الاشتراك رجع.')}>
          <p>العميل هيقدر يعدّل تاني لو مدة اشتراكه لسه سارية.</p>
        </ConfirmDialog>
      )}
      {dialog === 'approve' && (
        <ConfirmDialog {...shared} tone="brand" title="تقبل تغيير الخطة؟" confirmLabel="اقبل" disabled={quoted && !(Number(price) > 0)}
          onConfirm={() => run(() => api.post(`${changeBase}/approve`, quoted ? { monthlyPrice: Number(price) } : {}), 'الطلب اتقبل.')}>
          <p>الخطة الجديدة هتبدأ مع التجديد الجاي بعد دفع فاتورته.</p>
          {quoted && <AgreedPrice value={price} onChange={setPrice} />}
        </ConfirmDialog>
      )}
      {dialog === 'refuse' && <ReasonDialog {...shared} {...OWNER_REASON} title="ترفض تغيير الخطة؟" confirmLabel="ارفض الطلب" onConfirm={(reason) => run(() => api.post(`${changeBase}/reject`, { reason }), 'الطلب اترفض.')} />}
    </aside>
  )
}
