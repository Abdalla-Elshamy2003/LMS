import { useState } from 'react'
import { BookOpen, ClipboardList, FileQuestion, Paperclip, UserRound } from 'lucide-react'
import { fileUrl } from '../../lib/api'
import { fmtDate, fmtRate, fmtScore } from '../../lib/format'
import { ErrorState, Modal, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { ENROLLMENT_STATUS, HOMEWORK_STATUS } from './dashboard.config'

const ENROLLMENT_COLUMNS = [
  { key: 'courseTitle', header: 'الكورس', primary: true, cell: (i) => <span className="font-semibold text-ink-900">{i.courseTitle}</span> },
  { key: 'status', header: 'الحالة', cell: (i) => <Tag tone={(ENROLLMENT_STATUS[i.status] || {}).tone || 'neutral'}>{(ENROLLMENT_STATUS[i.status] || {}).label || 'غير محدد'}</Tag> },
]

const EXAM_COLUMNS = [
  { key: 'examTitle', header: 'الامتحان', primary: true, cell: (i) => <span className="font-semibold text-ink-900">{i.examTitle}</span> },
  { key: 'courseTitle', header: 'الكورس' },
  {
    key: 'percent', header: 'الدرجة',
    cell: (i) => (i.percent != null
      ? <Tag tone={i.percent >= 50 ? 'success' : 'danger'} className="tabular">{fmtScore(i.score)}/{fmtScore(i.maxScore)} ({fmtRate(i.percent)})</Tag>
      : <Tag>لم يُؤدَّ بعد</Tag>),
  },
]

const HOMEWORK_COLUMNS = [
  { key: 'title', header: 'الواجب', primary: true, cell: (i) => <span className="font-semibold text-ink-900">{i.title}</span> },
  { key: 'courseTitle', header: 'الكورس' },
  { key: 'deadline', header: 'الموعد', cell: (i) => fmtDate(i.deadline) },
  {
    key: 'myStatus', header: 'الحالة',
    cell: (i) => {
      const status = HOMEWORK_STATUS[i.myStatus] || HOMEWORK_STATUS.PENDING
      return (
        <span className="flex items-center gap-2">
          {i.myScore != null && <b className="tabular text-emerald-700">{fmtScore(i.myScore)}/{fmtScore(i.maxScore)}</b>}
          <Tag tone={status.tone}>{status.label}</Tag>
        </span>
      )
    },
  },
  { key: 'myFeedback', header: 'ملاحظة المدرس', cell: (i) => (i.myFeedback ? <span className="text-xs text-brand-800">{i.myFeedback}</span> : '—') },
  {
    key: 'myFileKey', header: 'الملف',
    cell: (i) => (i.myFileKey ? (
      <a href={fileUrl(i.myFileKey)} target="_blank" rel="noreferrer" className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline">
        <Paperclip size={13} aria-hidden="true" /> الملف المُسلَّم
      </a>
    ) : '—'),
  },
]

const TABS = [
  { key: 'enrollments', label: 'الكورسات', icon: BookOpen, columns: ENROLLMENT_COLUMNS, rowKey: 'id', topic: 'courses', empty: 'غير مسجَّل في أي كورس بعد' },
  { key: 'exams', label: 'الامتحانات', icon: FileQuestion, columns: EXAM_COLUMNS, rowKey: 'examId', topic: 'exams', empty: 'لا توجد امتحانات بعد' },
  { key: 'homework', label: 'الواجبات', icon: ClipboardList, columns: HOMEWORK_COLUMNS, rowKey: 'id', topic: 'exams', empty: 'لا توجد واجبات بعد' },
]

/** A child's courses, exams and homework in three tabs. `detail` is undefined while loading. */
export default function ChildDetailModal({ child, detail, onRetry, onClose }) {
  const [tabKey, setTabKey] = useState(TABS[0].key)
  const tab = TABS.find((t) => t.key === tabKey)
  const ready = detail && !detail.error

  return (
    <Modal open onClose={onClose} title={child.fullName} icon={UserRound} size="lg">
      <div role="tablist" aria-label="تفاصيل الطالب" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" role="tab" aria-selected={tabKey === key} onClick={() => setTabKey(key)}
            className={`btn ${tabKey === key ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700 hover:bg-ink-200'}`}>
            <Icon size={15} aria-hidden="true" /> {label}{ready ? ` (${detail[key].length})` : ''}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tab.label}>
        {detail?.error
          ? <ErrorState onRetry={onRetry} />
          : (
            <DataTable key={tab.key} caption={tab.label} columns={tab.columns} rows={ready ? detail[tab.key] : []} loading={!detail}
              rowKey={(row) => row[tab.rowKey]} topic={tab.topic} empty={{ title: tab.empty }} skeletonRows={3} maxHeight={null} />
          )}
      </div>
    </Modal>
  )
}
