import { CheckCircle2, History, MessageCircle, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { Modal, Resource, SkeletonList } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { ActionNotice, Figure, Money, PaidToggle } from './centerUi'
import { useDeskAction } from './useDeskAction'
import { fmtClock, fmtDay, num, whatsappLink } from './centerUtils'

const PRESENCE = {
  true: { label: 'حضر', icon: CheckCircle2, tone: 'text-emerald-700' },
  false: { label: 'غاب', icon: XCircle, tone: 'text-rose-700' },
}

/** One student's sessions since they joined: came or missed, and each fee collected or still owed. */
export default function StudentHistoryModal({ student, centerName, onClose }) {
  const history = useResource(`/center/students/${student.id}`)
  const desk = useDeskAction(history.reload)
  const collect = (row) => desk.run({
    key: row.attendanceId, call: () => api.put(`/center/attendance/${row.attendanceId}/paid`, { paid: !row.paid }), fail: 'تعذّر الحفظ',
  })
  const parent = student.parentPhone || student.phone

  const columns = [
    { key: 'date', header: 'اليوم', primary: true, cell: (row) => <b className="font-semibold text-ink-900">{fmtDay(row.date)}</b> },
    {
      key: 'present', header: 'الحضور',
      cell: (row) => {
        const { label, icon: Icon, tone } = PRESENCE[Boolean(row.present)]
        return (
          <span className="flex items-center gap-2 text-sm">
            <Icon size={18} className={tone} aria-hidden="true" />
            <span className="text-xs text-ink-600">{label}{row.present && ` الساعة ${fmtClock(row.at)}`}</span>
          </span>
        )
      },
    },
    {
      key: 'fee', header: 'الحصة', align: 'end',
      cell: (row) => (row.present && Number(row.amount) > 0
        ? <PaidToggle paid={row.paid} amount={row.amount} unpaidSuffix=" — تحصيل" disabled={desk.busyKey === row.attendanceId} onClick={() => collect(row)} />
        : <span className="text-xs text-ink-400">—</span>),
    },
  ]

  return (
    <Modal open onClose={onClose} title={`حضور ${student.name}`} icon={History} wide>
      <ActionNotice notice={desk.notice} className="mb-3" />
      <Resource resource={history} skeleton={<SkeletonList rows={4} className="h-12" />}>
        {(data) => (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Figure tone="success" label="حضر" value={num(data.attended)} />
              <Figure tone="danger" label="غاب" value={num(data.missed)} />
              <Figure tone="warning" label="عليه" value={<Money value={data.owed} />} />
            </div>
            {parent && data.missed > 0 && (
              <a target="_blank" rel="noreferrer" className="btn-soft w-full"
                href={whatsappLink(parent, `السلام عليكم، ده ${centerName}. ${student.name} غاب ${num(data.missed)} حصة ${student.subject} مع ${student.teacherName}.`)}>
                <MessageCircle size={17} aria-hidden="true" /> ابعت لولي الأمر على واتساب
              </a>
            )}
            <DataTable caption={`حصص ${student.name}`} columns={columns} rows={data.sessions} rowKey={(row) => `${row.date}-${row.groupName}`}
              topic="attendance" dense maxHeight={null} minWidth="min-w-[30rem]" empty={{ title: 'لسه مفيش حصص من ساعة ما اتضاف.', compact: true }} />
          </div>
        )}
      </Resource>
    </Modal>
  )
}
