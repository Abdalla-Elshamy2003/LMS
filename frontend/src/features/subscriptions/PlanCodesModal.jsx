import { useState } from 'react'
import { Copy, KeyRound, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Modal, Tag } from '../../components/ui'
import { monthsLabel, planLabel } from '../../lib/subscriptions'
import { ConfirmDialog, DataTable, Ltr, Notice, PendingButton } from '../_shared'
import LengthSelect from './LengthSelect'

const EMPTY = { title: 'لسه مفيش أكواد', hint: 'اعمل كود جديد وابعته للطالب اللي دفعلك.' }

/** One-time codes for a plan: the teacher makes one for a student who paid and sends it over. */
export default function PlanCodesModal({ plan, onClose }) {
  const codes = useResource(`/plans/${plan.id}/codes`)
  const [copied, setCopied] = useState('')
  const [months, setMonths] = useState(plan.months)
  const [revoking, setRevoking] = useState(null)
  const make = useAction(() => api.post(`/plans/${plan.id}/codes`, { count: 1, months }), { onSuccess: codes.reload })
  const revoke = useAction((c) => api.delete(`/plans/codes/${c.id}`), { onSuccess: () => { setRevoking(null); codes.reload() } })
  const copy = (code) => navigator.clipboard?.writeText(code).then(() => { setCopied(code); setTimeout(() => setCopied(''), 1500) })

  const columns = [
    {
      key: 'code', header: 'الكود', primary: true,
      cell: (c) => <Ltr className={`font-mono ${c.status === 'UNUSED' ? 'font-semibold text-ink-900' : 'text-ink-600 line-through'}`}>{c.code}</Ltr>,
    },
    { key: 'months', header: 'المدة', sortable: true, cell: (c) => monthsLabel(c.months || plan.months) },
    {
      key: 'status', header: 'الحالة', sortable: true,
      cell: (c) => (c.status === 'UNUSED'
        ? <Tag tone="brand">متاح</Tag>
        : c.status === 'REVOKED' ? <Tag tone="danger">ملغي</Tag> : <Tag tone="neutral">{c.usedBy ? `استخدمه ${c.usedBy}` : 'مستخدم'}</Tag>),
    },
    {
      key: 'copy', header: 'نسخ', align: 'end',
      cell: (c) => c.status === 'UNUSED' && (
        <button type="button" onClick={() => copy(c.code)} className="btn-ghost btn-sm" aria-label={`نسخ الكود ${c.code}`}>
          <Copy size={14} aria-hidden="true" /><span role="status">{copied === c.code ? 'اتنسخ' : 'نسخ'}</span>
        </button>
      ),
    },
  ]

  return (
    <Modal open onClose={onClose} title={`أكواد اشتراك — ${planLabel(plan)}`} size="lg" icon={KeyRound}
      description={`اعمل كود لطالب دفعلك وابعتهوله. أول ما يكتبه في لوحته (أو وهو بيسجّل) يتفتحله الاشتراك بالمدة اللي اخترتها على طول. كل كود بيستخدم مرة واحدة.`}
      footer={<PendingButton type="button" pending={make.pending} icon={KeyRound} onClick={() => make.run()} className="btn-primary">اعمل كود جديد</PendingButton>}>
      <Notice tone="danger" className="mb-3">{make.error}</Notice>
      {plan.extraOptions?.length > 0 && <LengthSelect plan={plan} value={months} onChange={setMonths} label="مدة الكود الجديد" className="mb-4 sm:max-w-xs" />}
      <DataTable caption={`أكواد ${planLabel(plan)}`} columns={columns} rows={codes.data} topic="payments"
        loading={codes.loading} error={codes.error} onRetry={codes.reload} empty={EMPTY} maxHeight={null} dense
        actionsLabel={(c) => `خيارات الكود ${c.code}`}
        rowActions={(c) => [{ label: 'إلغاء الكود', icon: XCircle, danger: true, hidden: c.status !== 'UNUSED', onClick: () => { revoke.clearError(); setRevoking(c) } }]} />
      {revoking && (
        <ConfirmDialog title="تلغي الكود؟" confirmLabel="الغي الكود" pending={revoke.pending} error={revoke.error} onConfirm={() => revoke.run(revoking)} onClose={() => setRevoking(null)}>
          <p>الكود <Ltr className="font-mono font-semibold">{revoking.code}</Ltr> مش هيشتغل مع أي طالب بعد كده.</p>
        </ConfirmDialog>
      )}
    </Modal>
  )
}
