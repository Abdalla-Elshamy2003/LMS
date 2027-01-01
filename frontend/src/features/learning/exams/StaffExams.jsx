import { useState } from 'react'
import { Database, FileQuestion, Lock, Plus, Search, Trash2 } from 'lucide-react'
import api from '../../../lib/api'
import { fmtNum } from '../../../lib/format'
import { useAuth } from '../../../lib/auth'
import { useAction, useResource } from '../../../hooks/useResource'
import { Modal, EmptyState, ErrorState, SkeletonList } from '../../../components/ui'
import { CourseSelect, Notice, Paged, PendingButton } from '../../_shared'
import AssessmentHeader from '../../assessment/AssessmentHeader'
import ExamBuilder from '../../assessment/ExamBuilder'
import ExamResults from '../../assessment/ExamResults'
import PillTab from '../PillTab'
import ExamCard from './ExamCard'
import QuestionBank from './QuestionBank'
import { EXAM_GRADERS, EXAM_STATE, byUrgency, examState } from './exams.config'

const HEAD = { title: 'الامتحانات وبنك الأسئلة', description: 'ابنِ امتحانك في أربع خطوات، اضبط الحماية ونافذة الوقت وسياسة النتائج، وتابع تحليل الأسئلة ونزاهة المحاولات من مكان واحد.' }

/** The teacher's exams: build, publish, close, reopen and read results; the question bank is its second tab. */
export default function StaffExams({ canAuthor }) {
  const { user } = useAuth()
  const exams = useResource('/exams')
  const courses = useResource('/courses', { initial: [] })
  // Head office sees its academies' courses but can only add an exam to its own.
  const editable = useResource(canAuthor ? '/courses?editable=true' : null, { initial: [] })
  const [tab, setTab] = useState('exams')
  const [courseFilter, setCourseFilter] = useState(''), [status, setStatus] = useState(''), [query, setQuery] = useState('')
  const [builder, setBuilder] = useState(null), [results, setResults] = useState(null), [confirm, setConfirm] = useState(null), [done, setDone] = useState('')
  const act = useAction(async (fn) => { setDone(''); await fn(); await exams.reload() }, { onSuccess: (_, _fn, ok) => { setDone(ok); setConfirm(null) } })
  const open = useAction((id) => api.get(`/exams/${id}`), { onSuccess: (data) => setBuilder({ existing: data }) })

  const now = Date.now()
  const state = (e) => examState(e, now)
  const list = exams.data || []
  const needle = query.trim().toLowerCase()
  const filtered = list.filter((e) => (!courseFilter || String(e.courseId) === courseFilter) && (!status || state(e) === status)
    && `${e.title} ${e.courseTitle || ''}`.toLowerCase().includes(needle)).sort(byUrgency(now))
  const filtering = filtered.length < list.length
  const inUse = new Set(list.map((e) => e.courseId))
  const sum = (key) => list.reduce((n, e) => n + (e[key] || 0), 0)
  const reset = () => { setCourseFilter(''); setStatus(''); setQuery('') }
  const closeResults = () => { setResults(null); exams.reload() }

  if (exams.error && !exams.data) return <div className="space-y-5"><AssessmentHeader {...HEAD} /><div className="card"><ErrorState message={exams.error} onRetry={exams.reload} /></div></div>
  return (
    <div className="space-y-5">
      <AssessmentHeader {...HEAD} actions={canAuthor && <button type="button" onClick={() => setBuilder({})} className="btn-primary"><Plus size={16} aria-hidden="true" /> امتحان جديد</button>}
        stats={[['الامتحانات', list.length], ['متاحة الآن', list.filter((e) => state(e) === 'LIVE').length], ['محاولات', sum('attempts')], ['بانتظار تصحيح يدوي', sum('pendingManual')]]} />
      <div className="flex flex-wrap items-center gap-2">
        <PillTab active={tab === 'exams'} onClick={() => setTab('exams')} icon={FileQuestion}>الامتحانات</PillTab>
        <PillTab active={tab === 'bank'} onClick={() => setTab('bank')} icon={Database}>بنك الأسئلة</PillTab>
      </div>
      {tab === 'exams' && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative w-full sm:w-56"><Search size={15} className="absolute start-3 top-3 text-ink-500" aria-hidden="true" /><input type="search" aria-label="ابحث عن امتحان" className="input w-full ps-9" placeholder="ابحث عن امتحان أو كورس" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <CourseSelect courses={(courses.data || []).filter((c) => inUse.has(c.id))} value={courseFilter} onChange={setCourseFilter} allLabel="كل الكورسات" hideLabel className="w-full sm:w-60" />
          <select aria-label="الحالة" className="input w-full sm:w-40" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">كل الحالات</option>{Object.entries(EXAM_STATE).map(([k, [v]]) => <option key={k} value={k}>{v}</option>)}</select>
          <p className="text-sm text-ink-500" aria-live="polite">{fmtNum(filtered.length)} امتحان</p>
        </div>
      )}
      <Notice tone="success">{done}</Notice>
      <Notice tone="danger">{!confirm && act.error || open.error}</Notice>

      {tab === 'bank' ? <QuestionBank canAuthor={canAuthor} /> : !exams.data ? <SkeletonList rows={3} className="h-40" /> : filtered.length === 0 ? (
        <div className="card"><EmptyState topic={filtering ? 'search' : 'exams'} title={filtering ? 'مفيش امتحانات بالتصفية دي' : 'لا توجد امتحانات'}
          hint={!filtering && canAuthor ? 'ابدأ بامتحان جديد: من البنك تلقائياً، أو باختيار يدوي، أو بورقة PDF.' : undefined}
          action={filtering ? <button type="button" className="btn-soft" onClick={reset}>إلغاء التصفية</button> : undefined} /></div>
      ) : (
        <Paged items={filtered} noun="امتحان" resetKey={`${query}|${courseFilter}|${status}`}>
          {(rows) => (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {rows.map((e) => (
                <ExamCard key={e.id} exam={e} state={state(e)} canAuthor={canAuthor} canGrade={EXAM_GRADERS.includes(user.role)} busy={act.pending || open.pending}
                  onResults={() => setResults(e)} onEdit={() => open.run(e.id)} onAsk={(action) => setConfirm({ exam: e, action })}
                  onPublish={() => act.run(() => api.post(`/exams/${e.id}/publish`), 'تم نشر الامتحان')}
                  onReopen={() => act.run(() => api.post(`/exams/${e.id}/reopen`), 'أُعيد فتح الامتحان')} />
              ))}
            </div>
          )}
        </Paged>
      )}

      {builder && <ExamBuilder courses={editable.data || []} existing={builder.existing} onClose={() => setBuilder(null)} onSaved={() => { setBuilder(null); exams.reload() }} />}
      {results && <ExamResults exam={results} onClose={closeResults} />}
      {confirm && <ConfirmExam {...confirm} pending={act.pending} error={act.error} onClose={() => setConfirm(null)}
        onConfirm={() => confirm.action === 'delete' ? act.run(() => api.delete(`/exams/${confirm.exam.id}`), 'تم حذف الامتحان')
          : act.run(() => api.post(`/exams/${confirm.exam.id}/close`), 'تم إغلاق الامتحان')} />}
    </div>
  )
}

function ConfirmExam({ exam, action, pending, error, onClose, onConfirm }) {
  const remove = action === 'delete'
  return (
    <Modal open onClose={onClose} icon={remove ? Trash2 : Lock} tone={remove ? 'danger' : 'brand'} title={remove ? 'حذف الامتحان' : 'إغلاق الامتحان'}
      footer={<><PendingButton type="button" pending={pending} className={remove || exam.inProgress ? 'btn-danger' : 'btn-primary'} onClick={onConfirm}>{remove ? 'حذف' : exam.inProgress ? 'اقفل وسلّم إجاباتهم' : 'إغلاق الامتحان'}</PendingButton>
        <button type="button" className="btn-ghost" onClick={onClose}>تراجع</button></>}>
      <div className="space-y-3 text-sm leading-7">
        {!remove && exam.inProgress > 0 && <Notice tone="warning">فيه {exam.inProgress} طالب بيحلّوا دلوقتي. لو قفلت، هيتسلّم اللي اتحفظ من إجاباتهم على طول ومش هيقدروا يكمّلوا.</Notice>}
        <p>{remove ? `سيُحذف «${exam.title}» نهائياً. لا توجد محاولات مرتبطة به.`
          : `بعد الإغلاق مفيش طالب يقدر يبدأ «${exam.title}»، ولو اخترت المراجعة «بعد إغلاق الامتحان» الطلاب هيشوفوا إجاباتهم. تقدر تفتحه تاني بعدين.`}</p>
        <Notice tone="danger">{error}</Notice>
      </div>
    </Modal>
  )
}
