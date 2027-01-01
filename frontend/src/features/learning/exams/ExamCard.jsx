import { AlertTriangle, BarChart3, CalendarClock, CheckCircle2, Clock, FileQuestion, FileUp, Hourglass, Lock, Pencil, Trash2, Unlock } from 'lucide-react'
import { EXAM_STATE } from './exams.config'

const at = (iso) => new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** One exam on the staff page: what it is, where it stands, and the actions its state allows. */
export default function ExamCard({ exam: e, state, canAuthor, canGrade, busy, onResults, onEdit, onPublish, onReopen, onAsk }) {
  const [label, tone] = EXAM_STATE[state]
  return (
    <div className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="truncate font-display text-lg font-bold text-ink-900" title={e.title}>{e.title}</h3><p className="mt-0.5 text-xs text-ink-500">{e.courseTitle || '—'}</p></div>
        <span className={`chip ${tone}`}>{label}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {e.pdfKey ? <span className="chip bg-rose-50 text-rose-600"><FileUp size={13} aria-hidden="true" /> ورقة للتحميل</span> : (
          <>
            <span className="chip bg-ink-100 text-ink-600"><Clock size={13} aria-hidden="true" /> {e.durationMinutes} د</span>
            <span className="chip bg-ink-100 text-ink-600"><FileQuestion size={13} aria-hidden="true" /> {e.questionCount} سؤال</span>
            <span className="chip bg-ink-100 text-ink-600">{e.totalPoints} درجة</span>
            <span className="chip bg-ink-100 text-ink-600">{e.attempts} محاولة</span>
          </>
        )}
        {e.inProgress > 0 && <span className="chip bg-brand-50 text-brand-700"><Hourglass size={12} aria-hidden="true" /> {e.inProgress} بيحلّوا دلوقتي</span>}
        {e.pendingManual > 0 && <span className="chip bg-amber-50 text-amber-700"><AlertTriangle size={12} aria-hidden="true" /> {e.pendingManual} للتصحيح</span>}
      </div>
      {(e.startAt || e.endAt) && (
        <p className="mt-2 text-xs text-ink-500"><CalendarClock size={12} className="inline" aria-hidden="true" /> {[e.startAt && `من ${at(e.startAt)}`, e.endAt && `حتى ${at(e.endAt)}`].filter(Boolean).join(' ')}</p>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {canGrade && !e.pdfKey && <button type="button" onClick={onResults} className="btn-soft flex-1"><BarChart3 size={15} aria-hidden="true" /> {e.pendingManual > 0 ? 'صحّح' : 'النتائج'}</button>}
        {canAuthor && <button type="button" onClick={onEdit} className="btn-ghost" aria-label={`تعديل ${e.title}`}><Pencil size={15} aria-hidden="true" /></button>}
        {canAuthor && state === 'DRAFT' && <button type="button" disabled={busy} onClick={onPublish} className="btn-primary"><CheckCircle2 size={15} aria-hidden="true" /> نشر</button>}
        {canAuthor && ['LIVE', 'SCHEDULED', 'ENDED'].includes(state) && <button type="button" disabled={busy} onClick={() => onAsk('close')} className="btn-ghost" aria-label={`إغلاق ${e.title}`}><Lock size={15} aria-hidden="true" /></button>}
        {canAuthor && state === 'CLOSED' && <button type="button" disabled={busy} onClick={onReopen} className="btn-ghost" aria-label={`إعادة فتح ${e.title}`}><Unlock size={15} aria-hidden="true" /></button>}
        {canAuthor && e.attempts === 0 && <button type="button" disabled={busy} onClick={() => onAsk('delete')} className="btn-ghost text-rose-600" aria-label={`حذف ${e.title}`}><Trash2 size={15} aria-hidden="true" /></button>}
      </div>
    </div>
  )
}
