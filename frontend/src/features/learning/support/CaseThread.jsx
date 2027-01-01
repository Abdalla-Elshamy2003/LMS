import { Tag } from '../../../components/ui'
import { MessageBubble, ReplyBox } from '../thread/Thread'
import { CATEGORY, PRIORITY, STATUS, statusOf } from './support.config'

/** One request: its header, the whole conversation, and the reply box while it is not closed. */
export default function CaseThread({ item, userId, canHandle, reply, onReplyChange, onSend, onStatus, pending }) {
  const status = statusOf(item.status, canHandle)
  return (
    <section aria-label={`طلب ${item.id}`} className="card flex min-h-[560px] flex-col overflow-hidden">
      <header className="border-b border-ink-200 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone={status.tone}>{status.label}</Tag>
              <Tag>{CATEGORY[item.category] || item.category}</Tag>
              <Tag tone={item.priority === 'URGENT' ? 'danger' : 'warning'}>{PRIORITY[item.priority] || item.priority}</Tag>
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-ink-900">{item.subject}</h3>
            <p className="mt-1 text-xs text-ink-500">
              طلب <bdi dir="ltr">#{item.id}</bdi> · {item.studentName && `${item.studentName} · `}{item.courseTitle || 'طلب عام'} · المسؤول: {item.assignedTeacherName || 'الإدارة'}
            </p>
          </div>
          {canHandle && (
            <select aria-label="حالة الطلب" className="input w-full sm:w-44" value={item.status} disabled={pending} onChange={(e) => onStatus(e.target.value)}>
              {Object.keys(STATUS).map((key) => <option key={key} value={key}>{statusOf(key, true).label}</option>)}
            </select>
          )}
        </div>
      </header>
      <ul className="flex-1 space-y-4 bg-ink-50 p-4 sm:p-6">
        {item.messages.map((m) => (
          <MessageBubble key={m.id} mine={m.authorUserId === userId} author={m.authorName} at={m.createdAt}>{m.body}</MessageBubble>
        ))}
      </ul>
      {item.status !== 'CLOSED' && (
        <div className="border-t border-ink-200 bg-white p-4">
          <ReplyBox value={reply} onChange={onReplyChange} onSend={onSend} pending={pending} showLabel />
        </div>
      )}
    </section>
  )
}
