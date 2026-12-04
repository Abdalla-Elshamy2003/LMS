import { useState } from 'react'
import { RefreshCw, Users, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Modal, Tag } from '../../components/ui'
import { fmtDay, monthsLabel, planLabel } from '../../lib/subscriptions'
import { DataTable, Ltr, Notice, PendingButton } from '../_shared'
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
  const [busyId, setBusyId] = useState(null)
  const act = useAction(async (row, request) => {
    setBusyId(row.studentId)
    try { return await request() } finally { setBusyId(null) }
  }, { onSuccess: subscribers.reload })

  const renew = (r) => {
    const starts = r.status === 'ACTIVE' ? `هيبدأ من ${fmtDay(r.endsAt)}.` : 'هيبدأ من النهارده.'
    if (!window.confirm(`تجديد ${r.studentName} ${monthsLabel(plan.months)}؟ ${starts}`)) return
    act.run(r, () => api.post(`/plans/${plan.id}/students/${r.studentId}/renew`))
  }
  const cancel = (r) => {
    if (!window.confirm(`إيقاف اشتراك ${r.studentName}؟ الكورسات هتتقفل عنده دلوقتي.`)) return
    act.run(r, () => api.post(`/plan-subscriptions/${r.subscriptionId}/cancel`))
  }

  const columns = [...COLUMNS, {
    key: 'actions', header: 'إجراءات', align: 'end',
    cell: (r) => (
      <div className="flex justify-end gap-2">
        <PendingButton type="button" pending={busyId === r.studentId} disabled={act.pending} icon={RefreshCw}
          onClick={() => renew(r)} className="btn-soft btn-sm" aria-label={`جدّد اشتراك ${r.studentName}`}>جدّد</PendingButton>
        {r.status === 'ACTIVE' && (
          <button type="button" disabled={act.pending} onClick={() => cancel(r)} className="btn-ghost btn-sm text-rose-700"
            aria-label={`إيقاف اشتراك ${r.studentName}`}><XCircle size={14} aria-hidden="true" />إيقاف</button>
        )}
      </div>
    ),
  }]

  return (
    <Modal open onClose={onClose} title={`المشتركين — ${planLabel(plan)}`} size="lg" icon={Users}>
      <Notice tone="danger" className="mb-3">{act.error}</Notice>
      <DataTable caption={`مشتركين ${planLabel(plan)}`} columns={columns} rows={subscribers.data} rowKey={(r) => r.studentId}
        loading={subscribers.loading} error={subscribers.error} onRetry={subscribers.reload} empty={EMPTY} topic="students" maxHeight={null} dense />
    </Modal>
  )
}
