import { useState } from 'react'
import { ArrowUpDown, Send } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field, Modal } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { fmtDate } from '../../../lib/format'
import { planPriceLabel, storageShort, studentsLabel, teachersLabel } from '../plans'
import { StatusChip, Unavailable } from './ApplicationPrimitives'

function PlanCard({ plan, tag, highlight = false, footer }) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? 'border-brand-300 bg-brand-50' : 'border-ink-200 bg-white'}`}>
      <StatusChip tone={highlight ? 'brand' : 'ink'}>{tag}</StatusChip>
      {plan ? (
        <>
          <p className="mt-2 font-display font-bold text-ink-900"><bdi>{plan.name}</bdi> · {planPriceLabel(plan)}</p>
          {!plan.custom && <p className="mt-1 text-xs text-ink-600">{teachersLabel(plan.teacherLimit)} · {studentsLabel(plan.studentLimit)} · <bdi dir="ltr">{storageShort(plan)}</bdi></p>}
        </>
      ) : <p className="mt-2 font-bold text-ink-900">الخطة <Unavailable /></p>}
      <p className="mt-2 text-xs font-bold text-ink-800">{footer}</p>
    </div>
  )
}

/**
 * «طلب تغيير الخطة» (design 21). Asking costs nothing and changes nothing today: once Droos accepts, the next renewal
 * invoice is for the new plan, which starts when that invoice is paid. A quote plan is agreed on first.
 */
export default function PlanChangeRequestModal({ currentPlan = null, targetPlan, periodEnd = null, onClose, onSent }) {
  const [note, setNote] = useState('')
  const send = useAction(() => api.post('/me/platform-subscription/plan-change-requests', { targetPlanKey: targetPlan.key, note: note.trim() || null }), { onSuccess: onSent })
  return (
    <Modal open onClose={onClose} dismissable={!send.pending} wide icon={ArrowUpDown} title={<>تغيير الخطة لـ <bdi>{targetPlan.name}</bdi></>}
      footer={(
        <>
          <PendingButton type="button" pending={send.pending} icon={Send} onClick={() => send.run()}>ابعت الطلب</PendingButton>
          <button type="button" className="btn-ghost" disabled={send.pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <div className="space-y-4 text-sm leading-7 text-ink-700">
        <p>مش هتدفع حاجة دلوقتي. {targetPlan.custom ? 'فريق دروس هيكلمك يتفق معاك على السعر والحدود،' : 'فريق دروس هيراجع طلبك،'} والخطة الجديدة هتبدأ مع التجديد الجاي بعد ما يتأكد دفع فاتورته.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <PlanCard plan={currentPlan} tag="الحالية" footer={periodEnd && <>مدفوعة لحد {fmtDate(periodEnd)}</>} />
          <PlanCard plan={targetPlan} tag="الجديدة" highlight footer="تبدأ مع التجديد الجاي" />
        </div>
        <Field label="ملاحظة لفريق دروس (اختياري)">
          {(p) => <textarea {...p} className="input" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <Notice tone="danger">{send.error}</Notice>
      </div>
    </Modal>
  )
}
