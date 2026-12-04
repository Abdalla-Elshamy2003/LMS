import { Avatar, Tag } from '../../components/ui'
import { fmtNum } from '../../lib/format'

export const subjectsOf = (teacher) => (teacher.subjects || '').split('·').map((s) => s.trim()).filter(Boolean)

/** Columns for the teachers table. `onOpen(teacher)` shows the teacher's groups. */
export const teacherColumns = (onOpen) => [
  {
    key: 'fullName', header: 'المدرس', primary: true, sortable: true,
    cell: (t) => (
      <button type="button" onClick={() => onOpen(t)} className="group flex min-h-[44px] items-center gap-3 text-start">
        <Avatar name={t.fullName} src={t.photoUrl} size={36} />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink-900 group-hover:text-brand-700 group-hover:underline">{t.fullName}</span>
          <span className="block truncate text-xs text-ink-500">{t.title || 'مدرس'}</span>
        </span>
      </button>
    ),
  },
  { key: 'subjects', header: 'المواد', cell: (t) => t.subjects || '—', className: 'max-w-[220px]' },
  { key: 'totalStudents', header: 'الطلاب', align: 'end', sortable: true, cell: (t) => <span className="font-semibold text-ink-900">{fmtNum(t.totalStudents)}</span> },
  { key: 'groups', header: 'الجروبات', align: 'end', sortable: true, sortValue: (t) => t.courses.length, cell: (t) => fmtNum(t.courses.length) },
  { key: 'schedule', header: 'المواعيد', cell: (t) => t.schedule || '—', className: 'max-w-[240px] text-xs' },
  { key: 'academyId', header: 'المساحة', cell: (t) => (t.academyId ? <Tag tone="grape">مساحة مستقلة</Tag> : <span className="text-ink-400">—</span>) },
]
