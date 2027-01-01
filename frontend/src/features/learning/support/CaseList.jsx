import { Tag } from '../../../components/ui'
import { timeAgo } from '../../../lib/format'
import { statusOf } from './support.config'

/** The requests on the start side; picking one opens its thread. */
export default function CaseList({ cases, selectedId, onSelect, staff = false }) {
  return (
    <nav aria-label="الطلبات" className="card max-h-[720px] overflow-y-auto p-2">
      <ul className="space-y-1">
        {cases.map((item) => {
          const status = statusOf(item.status, staff)
          const current = selectedId === item.id
          return (
            <li key={item.id}>
              <button type="button" onClick={() => onSelect(item.id)} aria-current={current ? 'true' : undefined}
                className={`w-full rounded-xl border p-3.5 text-start transition ${current ? 'border-brand-300 bg-brand-50' : 'border-transparent hover:bg-ink-50'}`}>
                <span className="flex items-center justify-between gap-2">
                  <Tag tone={status.tone}>{status.label}</Tag>
                  <span className="text-xs text-ink-500"><bdi dir="ltr">#{item.id}</bdi> · {timeAgo(item.lastMessageAt)}</span>
                </span>
                <span className="mt-2 line-clamp-2 block text-sm font-bold text-ink-900">{item.subject}</span>
                <span className="mt-1 block truncate text-xs text-ink-500">{[item.academyName, item.studentName || item.createdByName, item.assignedTeacherName || 'الإدارة'].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
