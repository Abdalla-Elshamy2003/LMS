import { useEffect, useState } from 'react'
import { fmtNum } from '../../../lib/format'
import { FileQuestion, Clock, ShieldCheck, Play, CheckCircle2, FileUp, Download, Lock, CalendarClock, Eye, AlertTriangle, XCircle, Hourglass } from 'lucide-react'
import api, { fileUrl } from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { timeLeft } from '../../../lib/csv'
import { Modal, EmptyState, ErrorState, SkeletonList } from '../../../components/ui'
import AssessmentHeader from '../../assessment/AssessmentHeader'
import ExamAttempt from '../../assessment/ExamAttempt'
import StudentExamReview from '../../assessment/StudentExamReview'
import { Paged } from '../../_shared'
import PillTab from '../PillTab'

const DONE = ['SUBMITTED', 'GRADED']
const WINDOWS = [['OPEN', 'متاح الآن', Play], ['UPCOMING', 'قادم', CalendarClock], ['CLOSED', 'انتهى', Lock]]
const EMPTY_TITLE = { OPEN: 'لا توجد امتحانات متاحة الآن', UPCOMING: 'لا توجد امتحانات قادمة', CLOSED: 'لا توجد امتحانات منتهية' }

/** A student's exams: what is open now, what is coming, and what has closed, with results and review. */

export default function StudentExams() {
  const [cards, setCards] = useState(null), [error, setError] = useState(''), [tab, setTab] = useState('OPEN'), [take, setTake] = useState(null), [review, setReview] = useState(null), [now, setNow] = useState(Date.now())
  const load = () => { setError(''); return api.get('/exams/my').then(r => setCards(r.data)).catch(e => setError(apiErrorMessage(e, 'تعذّر تحميل الامتحانات'))) }
  useEffect(() => { load(); const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])
  if (error) return <div className="space-y-5"><AssessmentHeader title="مساحة امتحاناتي" description="قاعة امتحان هادئة بحفظ تلقائي، ونتيجة فورية مع مراجعة لإجاباتك حين يتيحها المدرس." /><div className="card"><ErrorState message={error} onRetry={load} /></div></div>
  if (!cards) return <div className="space-y-5"><AssessmentHeader title="مساحة امتحاناتي" description="قاعة امتحان هادئة بحفظ تلقائي، ونتيجة فورية مع مراجعة لإجاباتك حين يتيحها المدرس." /><SkeletonList rows={3} className="h-40" /></div>
  const groups = { OPEN: cards.filter(c => c.window === 'OPEN'), UPCOMING: cards.filter(c => c.window === 'UPCOMING'), CLOSED: cards.filter(c => c.window === 'CLOSED') }
  const done = cards.filter(c => DONE.includes(c.myStatus))
  const avg = done.filter(c => c.myPercent != null).reduce((n, c, _, arr) => n + c.myPercent / arr.length, 0)
  // What still needs the student comes first: an exam they are in the middle of, then the ones not started.
  const rank = c => c.myStatus === 'IN_PROGRESS' ? 0 : DONE.includes(c.myStatus) ? 2 : 1
  const visible = [...groups[tab]].sort((a, b) => rank(a) - rank(b))
  return <div className="space-y-5">
    <AssessmentHeader title="مساحة امتحاناتي" description="قاعة امتحان هادئة بحفظ تلقائي، ونتيجة فورية مع مراجعة لإجاباتك حين يتيحها المدرس." stats={[['متاح الآن', groups.OPEN.filter(c => !DONE.includes(c.myStatus)).length], ['قادم', groups.UPCOMING.length], ['أنجزتها', done.length], ['متوسط درجاتي', done.length ? fmtNum(Math.round(avg)) + '٪' : '—']]} />
    <div className="flex flex-wrap gap-2" role="group" aria-label="نافذة الامتحان">{WINDOWS.map(([k, v, Icon]) => <PillTab key={k} active={tab === k} onClick={() => setTab(k)} icon={Icon}>{v} ({fmtNum(groups[k].length)})</PillTab>)}</div>
    {visible.length === 0 ? <div className="card"><EmptyState topic="exams" title={EMPTY_TITLE[tab]} hint={tab === 'OPEN' ? 'هتلاقي هنا كل امتحان ينشره مدرسك في كورساتك.' : undefined} /></div>
    : <Paged items={visible} noun="امتحان" resetKey={tab}>{rows => <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map(c => <StudentCard key={c.id} c={c} now={now} onStart={() => setTake(c)} onReview={() => setReview(c)} />)}</div>}</Paged>}
    {take && <ExamAttempt exam={take} onClose={() => { setTake(null); load() }} />}
    {review && <Modal open onClose={() => setReview(null)} icon={Eye} tone="grape" title={`مراجعة · ${review.title}`} size="lg"><StudentExamReview examId={review.id} onBack={() => setReview(null)} /></Modal>}
  </div>
}

function StudentCard({ c, now, onStart, onReview }) {
  const done = DONE.includes(c.myStatus)
  const opens = c.window === 'UPCOMING' ? timeLeft(c.startAt, now) : null
  const closes = c.window === 'OPEN' && c.endAt ? timeLeft(c.endAt, now) : null
  const tone = done ? (c.needsManualGrade ? 'border-amber-200' : c.myPassed ? 'border-emerald-200' : 'border-rose-200') : c.myStatus === 'IN_PROGRESS' ? 'border-brand-300' : 'border-ink-100/70'
  return <div className={`card flex flex-col border p-5 ${tone}`}>
    <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-display text-lg font-bold text-ink-900">{c.title}</h3><p className="mt-0.5 text-xs text-ink-500">{c.courseTitle}</p></div>
      {done ? <span className={`chip ${c.needsManualGrade ? 'bg-amber-50 text-amber-700' : c.myPassed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{c.needsManualGrade ? 'بانتظار التصحيح' : c.myPassed ? 'ناجح' : 'لم يجتز'}</span> : c.myStatus === 'IN_PROGRESS' ? <span className="chip bg-brand-50 text-brand-700"><Hourglass size={12} /> محاولة جارية</span> : c.window === 'UPCOMING' ? <span className="chip bg-ink-100 text-ink-600">قريباً</span> : c.window === 'CLOSED' ? <span className="chip bg-ink-100 text-ink-500">{c.pdfKey ? 'انتهى' : 'فاتك'}</span> : <span className="chip bg-brand-50 text-brand-700">متاح</span>}</div>
    <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className="chip bg-ink-100 text-ink-600"><Clock size={13} /> {c.durationMinutes} دقيقة</span>{c.pdfKey ? <span className="chip bg-rose-50 text-rose-600"><FileUp size={13} /> ورقة للتحميل</span> : <span className="chip bg-ink-100 text-ink-600"><FileQuestion size={13} /> {c.questionCount} سؤال</span>}<span className="chip bg-ink-100 text-ink-600">{c.totalPoints} درجة · نجاح {c.passPercent}٪</span></div>
    {(c.fullscreen || c.detectTabSwitch || c.disableCopy) && <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-amber-700"><ShieldCheck size={12} /> {[c.fullscreen && 'ملء الشاشة', c.detectTabSwitch && 'رصد المغادرة', c.disableCopy && 'منع النسخ'].filter(Boolean).join(' · ')}</p>}
    {opens && <p className="mt-3 rounded-xl bg-brand-50 p-2.5 text-xs text-brand-800"><CalendarClock size={12} className="inline" /> يفتح بعد {opens.text} · {new Date(c.startAt).toLocaleString('ar-EG', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</p>}
    {closes && !done && <p className={`mt-3 rounded-xl p-2.5 text-xs ${closes.ms < 3600e3 ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}><AlertTriangle size={12} className="inline" /> يغلق بعد {closes.text}</p>}
    {done && <div className="mt-4 flex items-end justify-between"><div>{c.myScore == null ? <p className="text-sm font-bold text-amber-800">درجتك هتظهر لما المدرس يخلّص تصحيح المقالي</p> : <p className="font-display text-3xl font-extrabold text-ink-900">{c.myScore}<span className="text-sm text-ink-500"> / {c.myMaxScore}</span></p>}<p className="text-xs text-ink-500">{c.myPercent != null && `${Math.round(c.myPercent)}٪ · `}سلّمت {new Date(c.mySubmittedAt).toLocaleDateString('ar-EG')}</p></div>{c.myPassed ? <CheckCircle2 size={34} className="text-emerald-500" /> : c.needsManualGrade ? <Hourglass size={30} className="text-amber-500" /> : <XCircle size={34} className="text-rose-400" />}</div>}
    <div className="mt-4 flex flex-wrap gap-2 pt-1">
      {c.pdfKey && (c.window === 'OPEN' ? <a href={fileUrl(c.pdfKey)} target="_blank" rel="noreferrer" className="btn-soft flex-1"><Download size={16} aria-hidden="true" /> تحميل الورقة</a> : <p className="flex-1 text-center text-xs text-ink-500">{c.window === 'UPCOMING' ? 'الورقة هتتفتح للتحميل في ميعادها' : 'ميعاد الورقة خلص'}</p>)}
      {!c.pdfKey && !done && c.window === 'OPEN' && <button onClick={onStart} className="btn-primary flex-1"><Play size={16} /> {c.myStatus === 'IN_PROGRESS' ? 'استكمال المحاولة' : 'بدء الامتحان'}</button>}
      {done && (c.canReview ? <button onClick={onReview} className="btn-soft flex-1"><Eye size={16} /> مراجعة إجاباتي</button> : <p className="flex-1 self-center text-center text-[11px] text-ink-500">{c.window === 'CLOSED' ? 'المدرس لم يتح المراجعة' : 'المراجعة تُتاح بعد إغلاق الامتحان'}</p>)}
    </div>
  </div>
}
