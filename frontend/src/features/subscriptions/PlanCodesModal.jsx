import { useState } from 'react'
import { Copy, KeyRound } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Modal, Tag } from '../../components/ui'
import { monthsLabel, planLabel } from '../../lib/subscriptions'
import { DataTable, Ltr, Notice, PendingButton } from '../_shared'

const EMPTY = { icon: KeyRound, title: 'لسه مفيش أكواد', hint: 'اعمل كود جديد وابعته للطالب اللي دفعلك.' }

/** One-time codes for a plan: the teacher makes one for a student who paid and sends it over. */
export default function PlanCodesModal({ plan, onClose }) {
  const codes = useResource(`/plans/${plan.id}/codes`)
  const [copied, setCopied] = useState('')
  const make = useAction(() => api.post(`/plans/${plan.id}/codes`, { count: 1 }), { onSuccess: codes.reload })
  const copy = (code) => navigator.clipboard?.writeText(code).then(() => { setCopied(code); setTimeout(() => setCopied(''), 1500) })

  const columns = [
    {
      key: 'code', header: 'الكود',
      cell: (c) => <Ltr className={`font-mono ${c.status === 'UNUSED' ? 'font-semibold text-ink-900' : 'text-ink-600 line-through'}`}>{c.code}</Ltr>,
    },
    {
      key: 'status', header: 'الحالة', sortable: true,
      cell: (c) => (c.status === 'UNUSED'
        ? <Tag tone="brand">متاح</Tag>
        : <Tag tone="neutral">{c.usedBy ? `استخدمه ${c.usedBy}` : 'مستخدم'}</Tag>),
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
    <Modal open onClose={onClose} title={`أكواد اشتراك — ${planLabel(plan)}`} size="lg">
      <p className="text-sm leading-relaxed text-ink-600">
        اعمل كود لطالب دفعلك وابعتهوله. أول ما يكتبه في لوحته (أو وهو بيسجّل) يتفتحله الاشتراك {monthsLabel(plan.months)} على طول. كل كود بيستخدم مرة واحدة.
      </p>
      <PendingButton type="button" pending={make.pending} icon={KeyRound} onClick={() => make.run()} className="btn-primary mt-4 w-full">اعمل كود جديد</PendingButton>
      <Notice tone="danger" className="mt-3">{make.error}</Notice>
      <DataTable className="mt-4" caption={`أكواد ${planLabel(plan)}`} columns={columns} rows={codes.data}
        loading={codes.loading} error={codes.error} onRetry={codes.reload} empty={EMPTY} maxHeight="max-h-72" dense />
    </Modal>
  )
}
