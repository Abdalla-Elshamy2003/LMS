import { useEffect, useMemo, useState } from 'react'
import { FileQuestion, Plus, FileUp, Sparkles, Pencil, Trash2, Search, CheckCircle2 } from 'lucide-react'
import api from '../../../lib/api'
import { fmtNum } from '../../../lib/format'
import { apiErrorMessage } from '../../../lib/apiError'
import { Modal, EmptyState, ErrorState, SkeletonList } from '../../../components/ui'
import QuestionEditor, { TYPES } from '../../assessment/QuestionEditor'
import AiGenerateModal from '../../assessment/AiGenerateModal'
import QuestionImport from '../../assessment/QuestionImport'
import PillTab from '../PillTab'
import { DIFFICULTY as DIFF, QUESTION_TYPE as TYPE } from './exams.config'

/** The shared question bank: search, filter, add by hand, import from a file or generate with AI. */

export default function QuestionBank({ canAuthor }) {
  const [data, setData] = useState(null), [q, setQ] = useState(''), [diff, setDiff] = useState(''), [type, setType] = useState(''), [subject, setSubject] = useState(''), [page, setPage] = useState(0)
  const [mine, setMine] = useState(false), [loadError, setLoadError] = useState('')
  const [showAi, setShowAi] = useState(false), [showImport, setShowImport] = useState(false), [editor, setEditor] = useState(null), [confirm, setConfirm] = useState(null), [notice, setNotice] = useState('')
  const load = () => api.get('/exams/questions', { params: { q, difficulty: diff, type, subject, mine, page, size: 20 } }).then(r => { setData(r.data); setLoadError('') }).catch(e => setLoadError(apiErrorMessage(e, 'تعذّر تحميل البنك')))
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [q, diff, type, subject, mine, page])
  const subjects = useMemo(() => [...new Set((data?.content || []).map(x => x.subject).filter(Boolean))], [data])
  const remove = async () => { try { await api.delete(`/exams/questions/${confirm.id}`); setNotice('تم حذف السؤال'); load() } catch (e) { setNotice(apiErrorMessage(e, 'تعذّر الحذف')) } finally { setConfirm(null) } }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative w-full sm:w-auto"><Search size={15} className="absolute start-3 top-3 text-ink-500" /><input value={q} onChange={e => { setQ(e.target.value); setPage(0) }} className="input w-full ps-9 sm:w-56" aria-label="ابحث في نص الأسئلة" placeholder="ابحث في نص الأسئلة..." /></label>
      {['', 'EASY', 'MEDIUM', 'HARD'].map(d => <PillTab key={d} active={diff === d} onClick={() => { setDiff(d); setPage(0) }}>{d ? DIFF[d].label : 'كل المستويات'}</PillTab>)}
      <select aria-label="النوع" className="input max-w-[170px]" value={type} onChange={e => { setType(e.target.value); setPage(0) }}><option value="">كل الأنواع</option>{TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input list="bank-subjects" aria-label="المادة" className="input max-w-[150px]" placeholder="المادة" value={subject} onChange={e => { setSubject(e.target.value); setPage(0) }} /><datalist id="bank-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
      <PillTab active={mine} onClick={() => { setMine(!mine); setPage(0) }}>أسئلتي أنا</PillTab>
      {canAuthor && <div className="ms-auto flex flex-wrap gap-2"><button onClick={() => setShowImport(true)} className="btn-ghost"><FileUp size={16} /> استيراد من ملف</button><button onClick={() => setShowAi(true)} className="btn-soft"><Sparkles size={16} /> توليد بالذكاء الاصطناعي</button><button onClick={() => setEditor({})} className="btn-primary"><Plus size={16} /> سؤال جديد</button></div>}
    </div>
    {notice && <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}
    {showAi && <AiGenerateModal onClose={() => setShowAi(false)} onSaved={() => { setShowAi(false); load() }} />}
    {showImport && <QuestionImport onClose={() => setShowImport(false)} onDone={() => { setNotice('تم استيراد الأسئلة إلى البنك'); load() }} />}
    {editor && <QuestionEditor question={editor.question} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setNotice(editor.question ? 'تم تعديل السؤال' : 'أُضيف السؤال إلى البنك'); load() }} />}
    {confirm && <Modal open onClose={() => setConfirm(null)} icon={Trash2} tone="danger" title="حذف السؤال" footer={<><button className="btn-danger" onClick={remove}>حذف</button><button className="btn-ghost" onClick={() => setConfirm(null)}>تراجع</button></>}><p className="text-sm leading-7">سيُحذف السؤال من البنك نهائياً. الأسئلة المستخدمة في امتحانات لا يمكن حذفها.</p></Modal>}
    {loadError ? <div className="card"><ErrorState message={loadError} onRetry={load} /></div> : !data ? <SkeletonList rows={5} className="h-24" /> : data.content.length === 0 ? <div className="card"><EmptyState topic="search" title="لا توجد أسئلة مطابقة" hint={canAuthor ? 'أضف سؤالاً يدوياً أو ولّد أسئلة بالذكاء الاصطناعي.' : undefined}
      action={(q || diff || type || subject || mine) ? <button type="button" className="btn-soft" onClick={() => { setQ(''); setDiff(''); setType(''); setSubject(''); setMine(false); setPage(0) }}>إلغاء التصفية</button> : undefined} /></div> : <div className="space-y-2">
      {data.content.map(qn => <div key={qn.id} className="card p-4"><div className="flex items-start gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><FileQuestion size={17} /></div>
        <div className="min-w-0 flex-1"><p className="font-semibold leading-7 text-ink-800">{qn.stem}</p>
          {qn.options?.length > 0 && <p className="mt-1 truncate text-xs text-emerald-800"><CheckCircle2 size={13} className="inline" aria-hidden="true" /> <span className="sr-only">الإجابة الصحيحة: </span>{qn.options.filter(o => o.correct).map(o => o.text).join('، ')}</p>}{qn.correctAnswer && <p className="mt-1 text-xs text-emerald-800"><CheckCircle2 size={13} className="inline" aria-hidden="true" /> <span className="sr-only">الإجابة الصحيحة: </span>{qn.correctAnswer.split('|').join(' أو ')}</p>}
          <div className="mt-2 flex flex-wrap gap-2 text-xs">{qn.subject && <span className="chip bg-ink-100 text-ink-600">{qn.subject}</span>}{qn.chapter && <span className="chip bg-ink-100 text-ink-500">{qn.chapter}</span>}<span className={`chip ${DIFF[qn.difficulty]?.c}`}>{DIFF[qn.difficulty]?.label}</span><span className="chip bg-grape-50 text-grape-700">{TYPE[qn.type] || qn.type}</span><span className="chip bg-ink-100 text-ink-500">{qn.points} درجة</span>{qn.usedInExams > 0 && <span className="chip bg-brand-50 text-brand-700">في {qn.usedInExams} امتحان</span>}{qn.explanation && <span className="chip bg-amber-50 text-amber-700">مع شرح</span>}</div></div>
        {canAuthor && !qn.editable && <span className="chip shrink-0 bg-ink-100 text-ink-500">لمدرس تاني</span>}
        {canAuthor && qn.editable && <div className="flex shrink-0 gap-1"><button aria-label="تعديل" onClick={() => setEditor({ question: qn })} className="grid h-11 w-11 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100"><Pencil size={15} /></button><button aria-label="حذف" disabled={qn.usedInExams > 0} onClick={() => setConfirm(qn)} className="grid h-11 w-11 place-items-center rounded-full text-ink-500 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"><Trash2 size={15} /></button></div>}</div></div>)}
      <div className="flex items-center justify-between text-sm text-ink-500"><button className="btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>السابق</button><span>صفحة {fmtNum(page + 1)} من {fmtNum(Math.max(1, data.totalPages))} · {fmtNum(data.totalElements)} سؤال</span><button className="btn-ghost" disabled={page >= data.totalPages - 1} onClick={() => setPage(page + 1)}>التالي</button></div>
    </div>}
  </div>
}
