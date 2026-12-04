import { UserX } from 'lucide-react'
import { fmtDate } from '../../lib/format'
import { DataTable, Ltr } from '../_shared'
import { LiftButton } from './BlockParts'
import { blockedKindLabel } from './blocks.config'

const rowKey = (row) => `${row.kind}-${row.academyId}-${row.userId}-${row.studentId}`

/** Everyone blocked right now, with the reason, who blocked them and when. */
export default function BlockedNow({ rows, onLift, pending }) {
  const columns = [
    {
      key: 'name', header: 'الحساب', sortable: true, cell: (row) => (
        <><p className="font-semibold text-ink-900">{row.name}</p>{row.login && <p className="text-xs text-ink-600"><Ltr>{row.login}</Ltr></p>}</>
      ),
    },
    { key: 'kind', header: 'نوع الحظر', cell: blockedKindLabel },
    { key: 'reason', header: 'السبب', cell: (row) => <p className="min-w-[200px] max-w-md whitespace-normal leading-relaxed">{row.reason}</p> },
    { key: 'blockedBy', header: 'حظره', cell: (row) => row.blockedBy || '—' },
    { key: 'blockedAt', header: 'التاريخ', sortable: true, className: 'whitespace-nowrap', cell: (row) => (row.blockedAt ? fmtDate(row.blockedAt) : '—') },
    { key: 'lift', header: 'إجراء', cell: (row) => <LiftButton name={row.name} pending={pending} onClick={() => onLift(row)} /> },
  ]
  return (
    <DataTable caption="المحظورين دلوقتي" columns={columns} rows={rows} rowKey={rowKey}
      empty={{ icon: UserX, title: 'مفيش حد محظور دلوقتي', hint: 'اللي تحظره هيظهر هنا بالسبب والتاريخ' }} />
  )
}
