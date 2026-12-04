import { useState } from 'react'
import { BookOpen, ClipboardList, FileQuestion, Paperclip } from 'lucide-react'
import { fileUrl } from '../../lib/api'
import { fmtDate } from '../../lib/format'
import { EmptyState, ErrorState, Modal, SkeletonList, Tag } from '../../components/ui'
import { HOMEWORK_STATUS } from './dashboard.config'

const ROW = 'rounded-xl border border-ink-200 p-3'

function EnrollmentRow({ item }) {
  return (
    <li className={`${ROW} flex items-center justify-between gap-3`}>
      <span className="text-sm font-semibold text-ink-900">{item.courseTitle}</span>
      <Tag tone="brand">{item.status}</Tag>
    </li>
  )
}

function ExamRow({ item }) {
  return (
    <li className={`${ROW} flex items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink-900">{item.examTitle}</p>
        <p className="text-xs text-ink-500">{item.courseTitle}</p>
      </div>
      {item.percent != null
        ? <Tag tone={item.percent >= 50 ? 'success' : 'danger'} className="tabular shrink-0">{item.score}/{item.maxScore} ({item.percent}٪)</Tag>
        : <Tag className="shrink-0">لم يُؤدَّ بعد</Tag>}
    </li>
  )
}

function HomeworkRow({ item }) {
  const status = HOMEWORK_STATUS[item.myStatus] || HOMEWORK_STATUS.PENDING
  return (
    <li className={ROW}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">{item.title}</p>
          <p className="text-xs text-ink-500">{item.courseTitle} · الموعد: {fmtDate(item.deadline)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {item.myScore != null && <span className="tabular font-bold text-emerald-700">{item.myScore}/{item.maxScore}</span>}
          <Tag tone={status.tone}>{status.label}</Tag>
        </div>
      </div>
      {item.myFeedback && <p className="mt-2 rounded-lg bg-brand-50 p-2 text-xs text-brand-800"><strong>ملاحظة المدرس:</strong> {item.myFeedback}</p>}
      {item.myFileKey && (
        <a href={fileUrl(item.myFileKey)} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline">
          <Paperclip size={13} aria-hidden="true" /> الملف المُسلَّم
        </a>
      )}
    </li>
  )
}

const TABS = [
  { key: 'enrollments', label: 'الكورسات', icon: BookOpen, Row: EnrollmentRow, rowKey: 'id', empty: 'غير مسجَّل في أي كورس بعد' },
  { key: 'exams', label: 'الامتحانات', icon: FileQuestion, Row: ExamRow, rowKey: 'examId', empty: 'لا توجد امتحانات بعد' },
  { key: 'homework', label: 'الواجبات', icon: ClipboardList, Row: HomeworkRow, rowKey: 'id', empty: 'لا توجد واجبات بعد' },
]

/** A child's courses, exams and homework in three tabs. `detail` is undefined while loading. */
export default function ChildDetailModal({ child, detail, onRetry, onClose }) {
  const [tabKey, setTabKey] = useState(TABS[0].key)
  const tab = TABS.find((t) => t.key === tabKey)
  const rows = detail?.[tab.key] || []
  const ready = detail && !detail.error

  return (
    <Modal open onClose={onClose} title={child.fullName} wide>
      <div role="tablist" aria-label="تفاصيل الطالب" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" role="tab" aria-selected={tabKey === key} onClick={() => setTabKey(key)}
            className={`btn ${tabKey === key ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700 hover:bg-ink-200'}`}>
            <Icon size={15} aria-hidden="true" /> {label}{ready ? ` (${detail[key].length})` : ''}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tab.label}>
        {!detail && <SkeletonList rows={3} className="h-14" />}
        {detail?.error && <ErrorState onRetry={onRetry} />}
        {ready && (rows.length === 0
          ? <EmptyState icon={tab.icon} title={tab.empty} />
          : <ul className="max-h-[50vh] space-y-2 overflow-y-auto pe-1">{rows.map((item) => <tab.Row key={item[tab.rowKey]} item={item} />)}</ul>)}
      </div>
    </Modal>
  )
}
