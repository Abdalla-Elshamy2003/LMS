import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { Tag } from '../../components/ui'
import { DataTable, Ltr } from '../_shared'

/** The clock time of a scan, to the second: two scans a few seconds apart must read differently. */
export function timeOf(at) {
  if (!at) return ''
  return new Date(at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

const EMPTY = { title: 'لسه مفيش قراءات', hint: 'أول كارت يتمرّر هيظهر هنا' }

const COLUMNS = [
  { key: 'fullName', header: 'الطالب', primary: true, cell: (r) => <span className="font-semibold text-ink-900">{r.fullName}</span> },
  { key: 'code', header: 'الكود', cell: (r) => <Ltr>{r.code}</Ltr> },
  { key: 'teacher', header: 'المدرس', cell: (r) => r.teacher?.name || '—' },
  {
    key: 'direction', header: 'الحركة',
    cell: (r) => (r.direction === 'IN'
      ? <Tag tone="success" icon={CheckCircle2}>دخول</Tag>
      : <Tag tone="warning" icon={ArrowRight}>خروج</Tag>),
  },
  { key: 'at', header: 'الوقت', cell: (r) => <span className="tabular">{timeOf(r.at)}</span> },
]

/** The station's latest scans, newest first, kept only for this sitting. */
export default function ScanHistory({ history }) {
  const rows = history.map((r, i) => ({ ...r, rowKey: `${r.studentId}-${r.at}-${i}` }))
  return (
    <section className="space-y-3">
      <h2 className="section-title">آخر القراءات</h2>
      <DataTable caption="آخر قراءات الكارتات" columns={COLUMNS} rows={rows} rowKey={(r) => r.rowKey} empty={EMPTY} topic="attendance" dense />
    </section>
  )
}
