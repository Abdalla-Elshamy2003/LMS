import { useState } from 'react'
import { RefreshCw, Users, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Modal, Tag } from '../../components/ui'
import { fmtDay, planLabel } from '../../lib/subscriptions'
import { ConfirmDialog, DataTable, Ltr } from '../_shared'
import LengthSelect from './LengthSelect'
import { subscriptionStatus } from './status'

const EMPTY = { title: 'لسه مفيش مشتركين', hint: 'فعّل الطلبات من «طلبات الاشتراك» أو ادّي الطالب كود.' }

const COLUMNS = [
  {
    key: 'studentName', header: 'الطالب', primary: true, sortable: true,
    cell: (r) => (
      <>
        <p className="font-semibold text-ink-900">{r.studentName}</p>
        <p className="flex flex-wrap gap-x-3 text-xs text-ink-600">{r.email && <Ltr>{r.email}</Ltr>}{r.phone && <Ltr>{r.phone}</Ltr>}</p>
      </>
    ),
  },
  { key: 'status', header: 'الحالة', sortable: true, cell: (r) => { const s = subscriptionStatus(r.status); return <Tag tone={s.tone}>{s.label}</Tag> } },
  {
    key: 'endsAt', header: 'الفترة', sortable: true,
    cell: (r) => (
      <>
        <p>من {fmtDay(r.startsAt)} لحد {fmtDay(r.endsAt)}</p>
        {r.status === 'ACTIVE' && <p className="text-xs text-ink-600">باقي {fmtNum(r.daysLeft)} يوم</p>}
      </>
    ),
  },
]

/** Who is subscribed to a plan: renew a student by hand, or stop a running subscription. */
export default function SubscribersModal({ plan, onClose }) {
  const subscribers = useResource(`/plans/${plan.id}/subscribers`)
  const [renewing, setRenewing] = useState(null)
  const [stopping, setStopping] = useState(null)
  const [months, setMonths] = useState(plan.months)
  const close = () => { setRenewing(null); setStopping(null) }
  const act = useAction((request) => request(), { onSuccess: () => { close(); subscribers.reload() } })
  const renew = (r) => { act.clearError(); setMonths(plan.months); setRenewing(r) }
  const cancel = (r) => { act.clearError(); setStopping(r) }

  const columns = [...COLUMNS, {
    key: 'actions', header: 'إجراءات', align: 'end',
    cell: (r) => (
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => renew(r)} className="btn-soft btn-sm" aria-label={`جدّد اشتراك ${r.studentName}`}><RefreshCw size={14} aria-hidden="true" />جدّد</button>
        {r.status === 'ACTIVE' && (
          <button type="button" onClick={() => cancel(r)} className="btn-ghost btn-sm text-rose-700"
            aria-label={`إيقاف اشتراك ${r.studentName}`}><XCircle size={14} aria-hidden="true" />إيقاف</button>
        )}
      </div>
    ),
  }]

  return (
    <Modal open onClose={onClose} title={`المشتركين — ${planLabel(plan)}`} size="lg" icon={Users}>
      <DataTable caption={`مشتركين ${planLabel(plan)}`} columns={columns} rows={subscribers.data} rowKey={(r) => r.studentId}
        loading={subscribers.loading} error={subscribers.error} onRetry={subscribers.reload} empty={EMPTY} topic="students" maxHeight={null} dense />
      {renewing && (
        <ConfirmDialog title={`تجديد ${renewing.studentName}`} confirmLabel="جدّد الاشتراك" tone="brand" pending={act.pending} error={act.error}
          onConfirm={() => act.run(() => api.post(`/plans/${plan.id}/students/${renewing.studentId}/renew`, { months }))} onClose={close}>
          <LengthSelect plan={plan} value={months} onChange={setMonths} />
          <p>{renewing.status === 'ACTIVE' ? `المدة الجديدة هتبدأ من ${fmtDay(renewing.endsAt)}.` : 'هيبدأ من النهارده.'}</p>
        </ConfirmDialog>
      )}
      {stopping && (
        <ConfirmDialog title={`توقف اشتراك ${stopping.studentName}؟`} confirmLabel="أوقف الاشتراك" pending={act.pending} error={act.error}
          onConfirm={() => act.run(() => api.post(`/plan-subscriptions/${stopping.subscriptionId}/cancel`))} onClose={close}>
          <p>كورسات الاشتراك هتتقفل عنده دلوقتي، إلا اللي مفتوحة له بباقة أو كود منفصل.</p>
        </ConfirmDialog>
      )}
    </Modal>
  )
}
