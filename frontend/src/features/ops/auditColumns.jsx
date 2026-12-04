import { Avatar } from '../../components/ui'
import { fmtDateTime } from '../../lib/format'
import { Ltr } from '../_shared'

const ACTIONS = { CREATE_STUDENT: 'إنشاء طالب', UPDATE_STUDENT: 'تعديل طالب', ADD_GUARDIAN: 'إضافة ولي أمر' }

export const AUDIT_COLUMNS = [
  {
    key: 'actorName', header: 'المستخدم', primary: true,
    cell: (a) => <span className="flex items-center gap-3"><Avatar name={a.actorName} size={32} color="bg-ink-700" /><span className="font-semibold text-ink-900">{a.actorName}</span></span>,
  },
  { key: 'action', header: 'الإجراء', cell: (a) => ACTIONS[a.action] || <Ltr>{a.action}</Ltr> },
  { key: 'entity', header: 'العنصر', cell: (a) => <Ltr className="text-xs">{a.entityType} #{a.entityId}</Ltr> },
  { key: 'newValue', header: 'القيمة الجديدة', className: 'max-w-[320px] break-words text-xs', cell: (a) => a.newValue || '—' },
  { key: 'createdAt', header: 'الوقت', cell: (a) => <span className="whitespace-nowrap">{fmtDateTime(a.createdAt)}</span> },
]
