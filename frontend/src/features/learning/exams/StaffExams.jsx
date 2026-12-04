import { useEffect, useState } from 'react'
import { FileQuestion, Clock, Database, Plus, CheckCircle2, BarChart3, FileUp, Pencil, Trash2, Lock, Unlock, Search, CalendarClock, AlertTriangle } from 'lucide-react'
import api from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { Modal, EmptyState, ErrorState, SkeletonList } from '../../../components/ui'
import AssessmentHeader from '../../assessment/AssessmentHeader'
import ExamBuilder from '../../assessment/ExamBuilder'
import ExamResults from '../../assessment/ExamResults'
import PillTab from '../PillTab'
import QuestionBank from './QuestionBank'
import { EXAM_STATE as LABEL, examState } from './exams.config'

/** The teacher's exams: build, publish, close, reopen and read results; the question bank is its second tab. */

export default function StaffExams({ canAuthor }) {
  const [tab, setTab] = useState('exams'), [exams, setExams] = useState(null), [courses, setCourses] = useState([]), [loadError, setLoadError] = useState('')
  const [courseFilter, setCourseFilter] = useState(''), [status, setStatus] = useState(''), [query, setQuery] = useState('')
  const [builder, setBuilder] = useState(null), [results, setResults] = useState(null), [confirm, setConfirm] = useState(null), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false)
  const load = () => { setLoadError(''); return api.get('/exams').then(r => setExams(r.data)).catch(e => setLoadError(apiErrorMessage(e, 'تعذّر تحميل الامتحانات'))) }
  useEffect(() => { load(); api.get('/courses').then(r => setCourses(r.data)).catch(() => {}) }, [])
  const now = Date.now()
  const state = e => examState(e, now)
  const filtered = (exams || []).filter(e => (!courseFilter || String(e.courseId) === courseFilter) && (!status || state(e) === status) && `${e.title} ${e.courseTitle || ''}`.includes(query))
  const act = async (fn, ok) => { setBusy(true); setNotice(''); try { await fn(); await load(); setNotice(ok) } catch (e) { setNotice(apiErrorMessage(e, 'تعذّر تنفيذ الإجراء')) } finally { setBusy(false); setConfirm(null) } }
  const openEdit = async e => { try { const { data } = await api.get(`/exams/${e.id}`); setBuilder({ existing: data }) } catch (x) { setNotice(apiErrorMessage(x, 'تعذّر فتح الامتحان')) } }
  const newExam = canAuthor && <button onClick={() => setBuilder({})} className="btn-primary"><Plus size={16} aria-hidden="true" /> امتحان جديد</button>
  const HEAD = { title: 'الامتحانات وبنك الأسئلة', description: 'ابنِ امتحانك في أربع خطوات، اضبط الحماية ونافذة الوقت وسياسة النتائج، وتابع تحليل الأسئلة ونزاهة المحاولات من مكان واحد.' }
  if (loadError) return <div className="space-y-5"><AssessmentHeader {...HEAD} /><div className="card"><ErrorState message={loadError} onRetry={load} /></div></div>
  const pendingManual = (exams || []).reduce((n, e) => n + (e.pendingManual || 0), 0)
  return <div className="space-y-5">
    <AssessmentHeader {...HEAD} actions={newExam} stats={[['الامتحانات', (exams || []).length], ['متاحة الآن', (exams || []).filter(e => state(e) === 'LIVE').length], ['محاولات', (exams || []).reduce((n, e) => n + (e.attempts || 0), 0)], ['بانتظار تصحيح يدوي', pendingManual]]} />
    <div className="flex flex-wrap items-center gap-2">
      <PillTab active={tab === 'exams'} onClick={() => setTab('exams')} icon={FileQuestion}>الامتحانات</PillTab><PillTab active={tab === 'bank'} onClick={() => setTab('bank')} icon={Database}>بنك الأسئلة</PillTab>
      {tab === 'exams' && <>
        <label className="relative w-full sm:w-auto"><Search size={15} className="absolute start-3 top-3 text-ink-500" /><input aria-label="بحث" className="input w-full ps-9 sm:w-44" placeholder="ابحث..." value={query} onChange={e => setQuery(e.target.value)} /></label>
        <select aria-label="الكورس" className="input max-w-[200px]" value={courseFilter} onChange={e => setCourseFilter(e.target.value)}><option value="">كل الكورسات</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        <select aria-label="الحالة" className="input max-w-[160px]" value={status} onChange={e => setStatus(e.target.value)}><option value="">كل الحالات</option>{Object.entries(LABEL).map(([k, [v]]) => <option key={k} value={k}>{v}</option>)}</select>
        <p className="text-sm text-ink-500">{filtered.length} امتحان</p>
      </>}
    </div>
    {notice && <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}
    {tab === 'exams' ? (!exams ? <SkeletonList rows={3} className="h-40" /> : filtered.length === 0 ? <div className="card"><EmptyState topic={(exams || []).length === 0 ? 'exams' : 'search'} title="لا توجد امتحانات" hint={canAuthor ? 'ابدأ بامتحان جديد: من البنك تلقائياً، أو باختيار يدوي، أو بورقة PDF.' : undefined} /></div>
      : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(e => { const s = state(e); return <div key={e.id} className="card flex flex-col p-5">
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-display text-lg font-bold text-ink-900">{e.title}</h3><p className="mt-0.5 text-xs text-ink-500">{e.courseTitle || '—'}</p></div><span className={`chip ${LABEL[s][1]}`}>{LABEL[s][0]}</span></div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className="chip bg-ink-100 text-ink-600"><Clock size={13} /> {e.durationMinutes} د</span>{e.pdfKey ? <span className="chip bg-rose-50 text-rose-600"><FileUp size={13} /> PDF</span> : <span className="chip bg-ink-100 text-ink-600"><FileQuestion size={13} /> {e.questionCount} سؤال</span>}<span className="chip bg-ink-100 text-ink-600">{e.totalPoints} درجة</span><span className="chip bg-ink-100 text-ink-600">{e.attempts} محاولة</span>{e.pendingManual > 0 && <span className="chip bg-amber-50 text-amber-700"><AlertTriangle size={12} /> {e.pendingManual} للتصحيح</span>}</div>
        {(e.startAt || e.endAt) && <p className="mt-2 text-[11px] text-ink-500"><CalendarClock size={12} className="inline" /> {e.startAt ? `من ${new Date(e.startAt).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}{e.endAt ? ` حتى ${new Date(e.endAt).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</p>}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
          <button onClick={() => setResults(e)} className="btn-soft flex-1"><BarChart3 size={15} /> النتائج</button>
          {canAuthor && <button onClick={() => openEdit(e)} className="btn-ghost" aria-label="تعديل"><Pencil size={15} /></button>}
          {canAuthor && s === 'DRAFT' && <button disabled={busy} onClick={() => act(() => api.post(`/exams/${e.id}/publish`), 'تم نشر الامتحان')} className="btn-primary" aria-label="نشر"><CheckCircle2 size={15} /> نشر</button>}
          {canAuthor && ['LIVE', 'SCHEDULED', 'ENDED'].includes(s) && <button disabled={busy} onClick={() => setConfirm({ exam: e, action: 'close' })} className="btn-ghost" aria-label="إغلاق"><Lock size={15} /></button>}
          {canAuthor && s === 'CLOSED' && <button disabled={busy} onClick={() => act(() => api.post(`/exams/${e.id}/reopen`), 'أُعيد فتح الامتحان')} className="btn-ghost" aria-label="إعادة فتح"><Unlock size={15} /></button>}
          {canAuthor && e.attempts === 0 && <button disabled={busy} onClick={() => setConfirm({ exam: e, action: 'delete' })} className="btn-ghost text-rose-600" aria-label="حذف"><Trash2 size={15} /></button>}
        </div>
      </div> })}</div>)
    : <QuestionBank canAuthor={canAuthor} />}
    {builder && <ExamBuilder courses={courses} existing={builder.existing} onClose={() => setBuilder(null)} onSaved={() => { setBuilder(null); load() }} />}
    {results && <ExamResults exam={results} onClose={() => { setResults(null); load() }} />}
    {confirm && <Modal open onClose={() => setConfirm(null)} icon={confirm.action === 'delete' ? Trash2 : Lock} tone={confirm.action === 'delete' ? 'danger' : 'brand'}
      title={confirm.action === 'delete' ? 'حذف الامتحان' : 'إغلاق الامتحان'}
      footer={<><button disabled={busy} className={confirm.action === 'delete' ? 'btn-danger' : 'btn-primary'} onClick={() => act(() => confirm.action === 'delete' ? api.delete(`/exams/${confirm.exam.id}`) : api.post(`/exams/${confirm.exam.id}/close`), confirm.action === 'delete' ? 'تم حذف الامتحان' : 'تم إغلاق الامتحان')}>{confirm.action === 'delete' ? 'حذف' : 'إغلاق الامتحان'}</button><button className="btn-ghost" onClick={() => setConfirm(null)}>تراجع</button></>}>
      <p className="text-sm leading-7">{confirm.action === 'delete' ? `سيُحذف «${confirm.exam.title}» نهائياً. لا توجد محاولات مرتبطة به.` : `بعد الإغلاق لا يستطيع أي طالب بدء «${confirm.exam.title}»، وتُتاح مراجعة الإجابات لمن اختار «بعد الإغلاق». يمكنك إعادة فتحه لاحقاً.`}</p>
    </Modal>}
  </div>
}
