import { Clock, GraduationCap } from 'lucide-react'
import { Avatar, Modal, Tag } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { DataTable } from '../_shared'

const GROUP_COLUMNS = [
  { key: 'title', header: 'الجروب', primary: true, sortable: true, cell: (c) => <span className="font-semibold text-ink-900">{c.title}</span> },
  { key: 'subject', header: 'المادة', cell: (c) => c.subject || '—' },
  { key: 'schedule', header: 'الموعد', cell: (c) => (c.schedule ? <Tag tone="mint" icon={Clock}>{c.schedule}</Tag> : '—') },
  { key: 'students', header: 'الطلاب', align: 'end', sortable: true, cell: (c) => <span className="tabular">{fmtNum(c.students)}</span> },
]

/** One teacher's groups: how many, how many students, and when each meets. */
export default function TeacherDetail({ teacher, onClose }) {
  const groups = teacher.courses
  return (
    <Modal open onClose={onClose} title={teacher.fullName} icon={GraduationCap} wide>
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Avatar name={teacher.fullName} src={teacher.photoUrl} size={56} />
          <div className="min-w-0">
            <p className="font-semibold text-ink-900">{teacher.title || 'مدرس'}</p>
            <p className="text-sm text-ink-500">{teacher.subjects}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 rounded-2xl border border-ink-200 sm:grid-cols-3">
          <div className="p-4"><dt className="text-xs text-ink-500">عدد الجروبات</dt><dd className="tabular font-display text-2xl font-extrabold text-ink-900">{fmtNum(groups.length)}</dd></div>
          <div className="border-s border-ink-200 p-4"><dt className="text-xs text-ink-500">إجمالي الطلاب</dt><dd className="tabular font-display text-2xl font-extrabold text-ink-900">{fmtNum(teacher.totalStudents)}</dd></div>
          <div className="col-span-2 border-t border-ink-200 p-4 sm:col-span-1 sm:border-s sm:border-t-0"><dt className="text-xs text-ink-500">المواعيد العامة</dt><dd className="mt-1 text-sm font-semibold text-ink-800">{teacher.schedule || '—'}</dd></div>
        </dl>
        <DataTable caption={`جروبات ${teacher.fullName}`} columns={GROUP_COLUMNS} rows={groups} topic="courses" maxHeight={null}
          minWidth="min-w-[520px]" dense
          empty={{ title: 'لا يُدرّس أي جروب حالياً', hint: 'الجروبات تظهر هنا بعد إسناد كورس للمدرس.' }} />
      </div>
    </Modal>
  )
}
