import { LogIn, LogOut } from 'lucide-react'
import { Tag } from '../../components/ui'
import { fmtDateTime } from '../../lib/format'
import { Ltr } from '../_shared'

const DIRECTION = {
  IN: { tone: 'success', icon: LogIn, label: 'دخول' },
  OUT: { tone: 'warning', icon: LogOut, label: 'خروج' },
}

export const GATE_COLUMNS = [
  { key: 'fullName', header: 'الطالب', sortable: true, primary: true, cell: (r) => <span className="font-semibold text-ink-900">{r.fullName}</span> },
  { key: 'code', header: 'الكود', cell: (r) => (r.code ? <Ltr>{r.code}</Ltr> : '—') },
  { key: 'grade', header: 'الصف', cell: (r) => r.grade || '—' },
  { key: 'teacher', header: 'المدرس', sortable: true, cell: (r) => r.teacher || '—' },
  {
    key: 'direction', header: 'الحركة',
    cell: (r) => { const d = DIRECTION[r.direction] || DIRECTION.OUT; return <Tag tone={d.tone} icon={d.icon}>{d.label}</Tag> },
  },
  { key: 'at', header: 'الوقت', sortable: true, cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.at)}</span> },
  { key: 'recordedBy', header: 'سجّلها', cell: (r) => r.recordedBy || '—' },
]

/** Totals for the day. Rows arrive newest-first, so the first entry seen per student is their latest movement. */
export function gateSummary(rows) {
  const latest = new Map()
  rows.forEach((r) => { if (!latest.has(r.studentId)) latest.set(r.studentId, r.direction) })
  return {
    total: rows.length,
    entries: rows.filter((r) => r.direction === 'IN').length,
    inside: [...latest.values()].filter((d) => d === 'IN').length,
  }
}
