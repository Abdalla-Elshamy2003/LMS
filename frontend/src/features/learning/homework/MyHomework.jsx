import { useEffect, useState } from 'react'
import { Clock, CheckCircle2, Upload, Paperclip, AlertTriangle, ListChecks, Search, RotateCcw } from 'lucide-react'
import api, { fileUrl } from '../../../lib/api'
import { fmtDate } from '../../../lib/format'
import { timeLeft } from '../../../lib/csv'
import { EmptyState, ErrorState, SkeletonList } from '../../../components/ui'
import AssessmentHeader from '../../assessment/AssessmentHeader'
import PillTab from '../PillTab'
import SubmitHomeworkModal from './SubmitHomeworkModal'
import { Paged } from '../../_shared'
import { STATUS_CFG, awaitsMarking, needsAction } from './homework.config'

const FILTERS = [['all', 'الكل'], ['todo', 'مطلوب مني'], ['waiting', 'بانتظار التصحيح'], ['GRADED', 'تم التصحيح']]

/** A student's homework: what is due first, then what waits for marking and what has been marked. */

export default function MyHomework() {
  const [items, setItems] = useState(null), [active, setActive] = useState(null), [filter, setFilter] = useState('all'), [query, setQuery] = useState(''), [error, setError] = useState(''), [now, setNow] = useState(Date.now())
  const load = () => api.get('/homework/my').then((r) => { setItems(r.data); setError('') }).catch(() => setError('تعذّر تحميل الواجبات'))
  useEffect(() => { load(); const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t) }, [])
  if (!items) return <div className="space-y-5"><AssessmentHeader title="واجباتي، خطوة بخطوة" description="راجع المطلوب ومعايير التصحيح، صوّر كراستك أو ارفع ملفك، وتابع تأكيد الاستلام وملاحظات مدرسك ودرجتك هنا." />{error ? <div className="card"><ErrorState message={error} onRetry={load} /></div> : <SkeletonList rows={3} className="h-40" />}</div>
  const todo = needsAction
  const visible = items.filter(a => (filter === 'all' || (filter === 'todo' ? todo(a) : filter === 'waiting' ? awaitsMarking(a) : a.myStatus === filter)) && `${a.title} ${a.courseTitle}`.includes(query)).sort((a, b) => (todo(a) === todo(b) ? 0 : todo(a) ? -1 : 1) || ((Date.parse(a.deadline) || Infinity) - (Date.parse(b.deadline) || Infinity)))
  return (
    <div className="space-y-5">
      <AssessmentHeader title="واجباتي، خطوة بخطوة" description="راجع المطلوب ومعايير التصحيح، صوّر كراستك أو ارفع ملفك، وتابع تأكيد الاستلام وملاحظات مدرسك ودرجتك هنا." stats={[['كل الواجبات', items.length], ['مطلوب تسليمها', items.filter(a => ['PENDING', 'MISSING'].includes(a.myStatus)).length], ['مطلوب تعديلها', items.filter(a => a.myStatus === 'RETURNED').length], ['تم تصحيحها', items.filter(a => a.myStatus === 'GRADED').length]]} />
      <div className="flex flex-wrap gap-2"><label className="relative w-full sm:w-auto"><Search size={15} className="absolute start-3 top-3 text-ink-500" /><input aria-label="ابحث في واجباتك" className="input w-full ps-9 sm:w-56" placeholder="اسم الواجب أو الكورس" value={query} onChange={e => setQuery(e.target.value)} /></label>{FILTERS.map(([k, v]) => <PillTab key={k} active={filter === k} onClick={() => setFilter(k)}>{v}</PillTab>)}</div>
      {items.length === 0 ? <div className="card"><EmptyState topic="exams" title="لا توجد واجبات بعد" hint="هتلاقي هنا كل واجب ينشره مدرسك في كورساتك." /></div> : visible.length === 0 ? <div className="card"><EmptyState topic="search" title="لا توجد واجبات تطابق بحثك" action={<button type="button" className="btn-soft" onClick={() => { setFilter('all'); setQuery('') }}>إلغاء التصفية</button>} /></div> : (
        <Paged items={visible} size={9} noun="واجب" resetKey={`${filter}|${query}`}>
          {(rows) => <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((a) => <StudentCard key={a.id} a={a} now={now} onOpen={() => setActive(a)} />)}</div>}
        </Paged>
      )}
      {active && <SubmitHomeworkModal assignment={active} onClose={() => { setActive(null); load() }} />}
    </div>
  )
}

function StudentCard({ a, now, onOpen }) {
  const cfg = STATUS_CFG[a.myStatus] || STATUS_CFG.PENDING
  const canSubmit = needsAction(a)
  const left = a.deadline && !a.mySubmittedAt ? timeLeft(a.deadline, now) : null
  // Work the teacher sent back is taken whenever it comes, as the server does.
  const closed = left?.late && !a.allowLate && a.myStatus !== 'RETURNED'
  const steps = [['استلام', !!a.mySubmittedAt || a.myStatus === 'GRADED'], ['تصحيح', a.myStatus === 'GRADED' || a.myStatus === 'RETURNED'], ['الدرجة', a.myStatus === 'GRADED']]
  const files = a.myFiles?.length ? a.myFiles : a.myFileKey ? [{ fileKey: a.myFileKey, name: 'الملف المُسلَّم' }] : []
  return <div className={`card flex flex-col p-5 ${a.myStatus === 'RETURNED' ? 'border-grape-200' : left && !left.late && left.ms < 86400e3 ? 'border-amber-200' : ''}`}>
    <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-display text-lg font-bold text-ink-900">{a.title}</h3><p className="mt-0.5 text-xs text-ink-500">{a.courseTitle}</p></div><span className="chip bg-ink-100 text-ink-500">{a.maxScore} درجة</span></div>
    {a.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-500">{a.description}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="inline-flex items-center gap-1 text-ink-500"><Clock size={12} /> {a.deadline ? fmtDate(a.deadline) : 'بدون موعد نهائي'}</span>
      {left && !left.late && <span className={`chip ${left.ms < 86400e3 ? 'bg-amber-50 text-amber-700' : 'bg-ink-100 text-ink-600'}`}>باقي {left.text}</span>}
      {left?.late && <span className="chip bg-rose-50 text-rose-700"><AlertTriangle size={11} /> {closed ? 'أُغلق التسليم' : `متأخر ${left.text}${a.latePenaltyPercent ? ` · خصم ${a.latePenaltyPercent}٪ لكل يوم` : ''}`}</span>}
      {a.rubric?.length > 0 && <span className="chip bg-brand-50 text-brand-700"><ListChecks size={11} /> {a.rubric.length} معايير</span>}</div>
    {a.fileKey && <a href={fileUrl(a.fileKey)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"><Paperclip size={13} /> ملف الواجب</a>}
    <ol className="mt-4 grid grid-cols-3 gap-1 text-center text-[11px] font-bold">{steps.map(([l, done], i) => <li key={l} className={`rounded-lg py-1.5 ${done ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-100 text-ink-500'}`}>{done ? <CheckCircle2 size={11} className="inline" /> : i + 1} {l}</li>)}</ol>
    <div className="mt-3 flex items-center justify-between"><span className={`chip ${cfg.c}`}>{cfg.label}</span>{a.myScore != null && <span className="text-lg font-extrabold text-emerald-600">{a.myScore}<span className="text-xs text-ink-500"> / {a.maxScore}</span></span>}</div>
    {a.myStatus === 'GRADED' && a.myPenaltyPercent > 0 && <p className="mt-1 text-[11px] text-amber-700">قبل خصم التأخير ({a.myPenaltyPercent}٪): {a.myRawScore}</p>}
    {a.myStatus === 'GRADED' && a.rubric?.length > 0 && a.myRubricScores && <ul className="mt-2 space-y-1 rounded-xl bg-ink-50 p-2 text-[11px]">{a.rubric.map(c => <li key={c.id} className="flex justify-between"><span>{c.title}</span><b>{a.myRubricScores[c.id] ?? '—'} / {c.maxPoints}</b></li>)}</ul>}
    {a.mySubmittedAt && <p className="mt-2 text-[11px] text-ink-500">وصل تسليمك {new Date(a.mySubmittedAt).toLocaleString('ar-EG')}{a.myResubmissions > 0 && ` · تحديث رقم ${a.myResubmissions}`}</p>}
    {a.myFeedback && <p className={`mt-2 rounded-xl p-2.5 text-xs leading-6 ${a.myStatus === 'RETURNED' ? 'bg-grape-50 text-grape-800' : 'bg-brand-50 text-brand-700'}`}><strong>{a.myStatus === 'RETURNED' ? 'المطلوب تعديله:' : 'ملاحظة المدرس:'}</strong> {a.myFeedback}</p>}
    {files.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{files.map(f => <a key={f.fileKey} href={fileUrl(f.fileKey)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-ink-100 px-2 py-1 text-[11px] font-semibold text-ink-600 hover:bg-brand-50"><Paperclip size={11} /> {f.name?.length > 18 ? f.name.slice(0, 16) + '…' : f.name}</a>)}</div>}
    <div className="mt-auto pt-4">{a.myStatus === 'GRADED' ? <p className="text-center text-xs text-emerald-700">تم اعتماد الدرجة · التسليم محفوظ</p> : closed && canSubmit ? <p className="text-center text-xs text-rose-600">انتهى موعد التسليم ولا يقبل هذا الواجب التأخير</p> : canSubmit ? <button onClick={onOpen} className="btn-primary w-full">{a.myStatus === 'RETURNED' ? <><RotateCcw size={16} /> أعد التسليم بعد التعديل</> : <><Upload size={16} /> تسليم الواجب</>}</button> : <button onClick={onOpen} className="btn-ghost w-full">تحديث التسليم قبل التصحيح</button>}</div>
  </div>
}
