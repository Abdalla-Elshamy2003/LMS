import { Link } from 'react-router-dom'
import { Avatar } from '../../components/ui'
import { fmtRate } from '../../lib/format'
import { Ltr, StatusTag } from '../_shared'

export const ACADEMIC_FILTERS = [
  { value: '', label: 'الكل' },
  { value: 'EXCELLENT', label: 'متفوق' },
  { value: 'GOOD', label: 'جيد' },
  { value: 'AVERAGE', label: 'متوسط' },
  { value: 'NEEDS_ATTENTION', label: 'يحتاج متابعة' },
  { value: 'AT_RISK', label: 'معرّض للخطر' },
  { value: 'NO_DATA', label: 'لسه مفيش بيانات' },
]

const percent = (value) => <span className="font-semibold text-ink-900">{fmtRate(value)}</span>

export const STUDENT_COLUMNS = [
  {
    key: 'fullName', header: 'الطالب', primary: true,
    cell: (s) => (
      <Link to={`/app/students/${s.id}`} className="group flex min-h-[44px] items-center gap-3">
        <Avatar name={s.fullName} size={36} />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink-900 group-hover:text-brand-700 group-hover:underline">{s.fullName}</span>
          <span className="block text-xs text-ink-500"><Ltr>{s.code}</Ltr> · {s.grade || '—'}</span>
        </span>
      </Link>
    ),
  },
  {
    key: 'contact', header: 'التواصل',
    cell: (s) => (s.email || s.phone
      ? <span className="flex flex-col items-start text-xs text-ink-600">{s.phone && <Ltr>{s.phone}</Ltr>}{s.email && <Ltr>{s.email}</Ltr>}</span>
      : '—'),
  },
  { key: 'academicStatus', header: 'المستوى', cell: (s) => <StatusTag kind="academic" value={s.academicStatus} /> },
  { key: 'overallPercent', header: 'المعدل', align: 'end', cell: (s) => percent(s.overallPercent) },
  { key: 'attendanceRate', header: 'الحضور', align: 'end', cell: (s) => percent(s.attendanceRate) },
  { key: 'homeworkRate', header: 'الواجبات', align: 'end', cell: (s) => percent(s.homeworkRate) },
  { key: 'status', header: 'الحالة', cell: (s) => <StatusTag kind="student" value={s.status} /> },
]
