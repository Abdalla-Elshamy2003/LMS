import { useEffect, useState } from 'react'
import { FileCheck, Clock, Plus, Paperclip, Pencil, Trash2, ListChecks, Search, Users } from 'lucide-react'
import api, { fileUrl } from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { fmtDate, fmtNum } from '../../../lib/format'
import { Modal, EmptyState, ErrorState, SkeletonList, ProgressBar } from '../../../components/ui'
import AssessmentHeader from '../../assessment/AssessmentHeader'
import SubmissionReview from '../../assessment/SubmissionReview'
import { CourseSelect, Notice, Paged } from '../../_shared'
import AssignmentForm from './AssignmentForm'

/** The teacher's assignments, the ones with marking waiting first. */

export default function StaffHomework({ isStaff }) {
  const [items, setItems] = useState(null), [courses, setCourses] = useState([]), [editable, setEditable] = useState([]), [query, setQuery] = useState(''), [error, setError] = useState(''), [courseFilter, setCourseFilter] = useState(''), [status, setStatus] = useState('')
  const [active, setActive] = useState(null), [editor, setEditor] = useState(null), [confirm, setConfirm] = useState(null), [notice, setNotice] = useState(''), [failed, setFailed] = useState(''), [coursesFailed, setCoursesFailed] = useState(false)
  const load = () => api.get('/homework/assignments').then((r) => { setItems(r.data); setError('') }).catch(() => setError('تعذّر تحميل الواجبات'))
  const loadCourses = () => Promise.all([api.get('/courses'), isStaff ? api.get('/courses?editable=true') : { data: [] }])
    .then(([all, mine]) => { setCourses(all.data); setEditable(mine.data); setCoursesFailed(false) }).catch(() => setCoursesFailed(true))
  useEffect(() => { load(); loadCourses() }, [isStaff])
  const newAssignment = isStaff && <button onClick={() => setEditor({})} className="btn-primary"><Plus size={16} /> واجب جديد</button>
  if (!items) return <div className="space-y-5"><AssessmentHeader title="الواجبات والتصحيح" description="انشر المطلوب مع معايير واضحة وسياسة تأخير، ثم صحّح من استوديو واحد: معاينة التسليم، معايير بنقرة، وبنك ملاحظاتك." actions={newAssignment} />{error ? <div className="card"><ErrorState message={error} onRetry={load} /></div> : <SkeletonList rows={3} className="h-40" />}</div>
  const now = Date.now()
  const stateOf = a => a.deadline && Date.parse(a.deadline) < now ? 'CLOSED' : a.startAt && Date.parse(a.startAt) > now ? 'SCHEDULED' : 'OPEN'
  const filtered = items.filter((a) => `${a.title} ${a.courseTitle}`.includes(query) && (!courseFilter || String(a.courseId) === courseFilter) && (!status || (status === 'PENDING' ? a.submitted - a.graded > 0 : stateOf(a) === status))).sort((x, y) => (y.submitted - y.graded) - (x.submitted - x.graded) || (stateOf(x) === 'CLOSED') - (stateOf(y) === 'CLOSED') || y.id - x.id)
  const remove = async () => { try { await api.delete(`/homework/assignments/${confirm.id}`); setFailed(''); setNotice('تم حذف الواجب'); load() } catch (e) { setNotice(''); setFailed(apiErrorMessage(e, 'تعذّر الحذف')) } finally { setConfirm(null) } }
  return (
    <div className="space-y-5">
      <AssessmentHeader title="الواجبات والتصحيح" description="انشر المطلوب مع معايير واضحة وسياسة تأخير، ثم صحّح من استوديو واحد: معاينة التسليم، معايير بنقرة، وبنك ملاحظاتك." actions={newAssignment} stats={[['واجبات منشورة', items.length], ['بانتظار التصحيح', items.reduce((n, a) => n + a.submitted - a.graded, 0)], ['تم تصحيحها', items.reduce((n, a) => n + a.graded, 0)], ['لم يسلّموا', items.reduce((n, a) => n + a.missing, 0)]]} />
      <div className="flex flex-wrap items-center gap-2"><label className="relative w-full sm:w-auto"><Search size={15} className="absolute start-3 top-3 text-ink-500" /><input aria-label="بحث الواجبات" className="input w-full ps-9 sm:w-56" value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث عن واجب أو كورس" /></label>
        <CourseSelect courses={courses.filter((c) => items.some((a) => a.courseId === c.id))} value={courseFilter} onChange={setCourseFilter} allLabel="كل الكورسات" hideLabel className="w-full sm:w-60" />
        <select aria-label="الحالة" className="input w-full sm:w-44" value={status} onChange={e => setStatus(e.target.value)}><option value="">كل الحالات</option><option value="PENDING">فيها تصحيح معلّق</option><option value="OPEN">مفتوحة للتسليم</option><option value="SCHEDULED">مجدولة</option><option value="CLOSED">انتهى موعدها</option></select>
        <p className="text-sm text-ink-500">{fmtNum(filtered.length)} واجب</p>
      </div>
      <Notice tone="success">{notice}</Notice><Notice tone="danger">{failed}</Notice>
      {coursesFailed && <Notice tone="danger">قايمة الكورسات ماحمّلتش، فمش هتقدر تختار كورس لواجب جديد. <button type="button" className="btn-ghost btn-sm" onClick={loadCourses}>جرّب تاني</button></Notice>}
      {filtered.length === 0 ? <div className="card"><EmptyState topic={items.length === 0 ? 'exams' : 'search'} title={items.length ? 'مفيش واجبات بالتصفية دي' : 'لا توجد واجبات'} action={items.length ? <button type="button" className="btn-soft" onClick={() => { setQuery(''); setCourseFilter(''); setStatus('') }}>إلغاء التصفية</button> : undefined} hint={isStaff && !items.length ? 'أنشئ واجباً بملف أو تعليمات، وحدّد معايير التصحيح ليعرف الطالب المطلوب بالضبط.' : undefined} /></div> : (
        <Paged items={filtered} noun="واجب" resetKey={`${query}|${courseFilter}|${status}`}>{(rows) => <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((a) => { const s = stateOf(a); const pending = a.submitted - a.graded; return (
            <div key={a.id} className={`card flex flex-col p-5 ${pending > 0 ? 'border-brand-200' : ''}`}>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-display text-lg font-bold text-ink-900">{a.title}</h3><p className="mt-0.5 text-xs text-ink-500">{a.courseTitle}</p></div><span className={`chip ${s === 'CLOSED' ? 'bg-ink-100 text-ink-500' : s === 'SCHEDULED' ? 'bg-brand-50 text-brand-700' : 'bg-emerald-50 text-emerald-700'}`}>{s === 'CLOSED' ? 'انتهى الموعد' : s === 'SCHEDULED' ? 'مجدول' : 'مفتوح'}</span></div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="inline-flex items-center gap-1 text-ink-500"><Clock size={12} /> {a.deadline ? fmtDate(a.deadline) : 'بدون موعد'}</span><span className="chip bg-ink-100 text-ink-500">{a.maxScore} درجة</span>{a.rubric?.length > 0 && <span className="chip bg-brand-50 text-brand-700"><ListChecks size={11} /> {a.rubric.length} معايير</span>}{!a.allowLate && <span className="chip bg-rose-50 text-rose-600">بدون تأخير</span>}{a.allowLate && a.latePenaltyPercent > 0 && <span className="chip bg-amber-50 text-amber-700">خصم {a.latePenaltyPercent}٪/يوم</span>}</div>
              {a.fileKey && <a href={fileUrl(a.fileKey)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"><Paperclip size={13} /> ملف الواجب المرفق</a>}
              <div className="mt-4"><div className="mb-1 flex justify-between text-[11px] text-ink-500"><span><Users size={11} className="inline" /> سلّم {a.submitted} من {a.enrolled}</span>{a.avgPercent != null && <span>متوسط {a.avgPercent}٪</span>}</div><ProgressBar value={a.enrolled ? a.submitted / a.enrolled * 100 : 0} color={a.enrolled && a.submitted === a.enrolled ? 'bg-emerald-500' : 'bg-brand-500'} /></div>
              <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-xs">
                <div className="rounded-xl bg-brand-50 py-1.5"><p className="font-extrabold text-brand-600">{pending}</p><p className="text-[11px] text-brand-800">للتصحيح</p></div>
                <div className="rounded-xl bg-emerald-50 py-1.5"><p className="font-extrabold text-emerald-600">{a.graded}</p><p className="text-[11px] text-emerald-800">مُصحَّح</p></div>
                <div className="rounded-xl bg-grape-50 py-1.5"><p className="font-extrabold text-grape-600">{a.returned}</p><p className="text-[11px] text-grape-800">للتعديل</p></div>
                <div className="rounded-xl bg-rose-50 py-1.5"><p className="font-extrabold text-rose-600">{a.missing}</p><p className="text-[11px] text-rose-800">غائب</p></div>
              </div>
              {isStaff && <div className="mt-4 flex gap-2 border-t border-ink-100 pt-4"><button onClick={() => setActive(a)} className="btn-soft flex-1"><FileCheck size={16} /> {pending > 0 ? `تصحيح (${pending})` : 'التسليمات'}</button><button onClick={() => setEditor({ assignment: a })} className="btn-ghost" aria-label="تعديل"><Pencil size={15} /></button><button onClick={() => setConfirm(a)} disabled={a.graded > 0} className="btn-ghost text-rose-600 disabled:opacity-30" aria-label="حذف"><Trash2 size={15} /></button></div>}
            </div>
          ) })}
        </div>}</Paged>
      )}
      {active && <SubmissionReview assignment={active} onClose={() => { setActive(null); load() }} />}
      {editor && <AssignmentForm courses={editable} assignment={editor.assignment} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setNotice(editor.assignment ? 'تم حفظ التعديلات' : 'نُشر الواجب لطلاب الكورس'); load() }} />}
      {confirm && <Modal open onClose={() => setConfirm(null)} icon={Trash2} tone="danger" title="حذف الواجب" footer={<><button className="btn-danger" onClick={remove}>حذف</button><button className="btn-ghost" onClick={() => setConfirm(null)}>تراجع</button></>}><p className="text-sm leading-7">سيُحذف «{confirm.title}» وكل التسليمات غير المصحَّحة المرتبطة به. الواجبات التي لها درجات معتمدة لا يمكن حذفها.</p></Modal>}
    </div>
  )
}
