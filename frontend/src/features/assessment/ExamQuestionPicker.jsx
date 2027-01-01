import { useEffect, useState } from 'react'
import { Plus, CheckCircle2, Trash2, ArrowUp, ArrowDown, Search } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { EmptyState, ErrorState, PageLoader } from '../../components/ui'
import { TYPES } from './QuestionEditor'

export const DIFF = { EASY: 'سهل', MEDIUM: 'متوسط', HARD: 'صعب' }

/** Hand-picking an exam's questions: the bank on one side, the exam's own list with its order and marks on the other. */
export default function ExamQuestionPicker({ selected, setSelected, total, frozen }) {
  const [q, setQ] = useState(''), [diff, setDiff] = useState(''), [type, setType] = useState(''), [data, setData] = useState(null), [page, setPage] = useState(0)
  const [mine, setMine] = useState(false), [failed, setFailed] = useState(false), [tries, setTries] = useState(0)
  useEffect(() => { const t = setTimeout(() => api.get('/exams/questions', { params: { q, difficulty: diff, type, mine, page, size: 12 } }).then(r => { setData(r.data); setFailed(false) }).catch(() => setFailed(true)), 250); return () => clearTimeout(t) }, [q, diff, type, mine, page, tries])
  const add = qn => { if (!selected.some(s => s.id === qn.id)) setSelected([...selected, { ...qn, pointsOverride: null }]) }
  const move = (i, d) => { const n = [...selected]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setSelected(n) }
  return <div className="grid gap-4 md:grid-cols-2">
    <div className="min-w-0"><p className="mb-2 text-xs font-bold text-ink-500">بنك الأسئلة</p>
      <div className="flex gap-2"><label className="relative flex-1"><Search size={15} className="absolute start-3 top-3 text-ink-400" /><input className="input ps-9" placeholder="ابحث..." value={q} onChange={e => { setQ(e.target.value); setPage(0) }} /></label><select className="input w-28" value={diff} onChange={e => { setDiff(e.target.value); setPage(0) }}><option value="">الصعوبة</option>{Object.entries(DIFF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div className="mt-2 flex gap-2">
        <select className="input" value={type} onChange={e => { setType(e.target.value); setPage(0) }}><option value="">كل الأنواع</option>{TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button type="button" onClick={() => { setMine(!mine); setPage(0) }} className={`chip shrink-0 border ${mine ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-600'}`}>أسئلتي</button>
      </div>
      <div className="mt-2 space-y-2">{failed ? <ErrorState message="بنك الأسئلة ماحمّلش." onRetry={() => setTries(tries + 1)} /> : !data ? <PageLoader /> : data.content.map(qn => { const on = selected.some(s => s.id === qn.id); return <div key={qn.id} className="flex items-center gap-2 rounded-xl border border-ink-100 p-2.5"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{qn.stem}</p><p className="text-[11px] text-ink-400">{TYPES.find(([k]) => k === qn.type)?.[1]} · {DIFF[qn.difficulty]} · {qn.points} درجة</p></div><button type="button" disabled={on || frozen} onClick={() => add(qn)} aria-label="إضافة" className={`rounded-lg p-1.5 ${on ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-700'}`}>{on ? <CheckCircle2 size={16} /> : <Plus size={16} />}</button></div> })}{!failed && data && !data.content.length && <EmptyState compact topic="search" title="لا توجد أسئلة مطابقة" />}</div>
      {!failed && data && data.totalPages > 1 && <div className="mt-2 flex items-center justify-between text-xs"><button className="btn-ghost px-3 py-1" disabled={page === 0} onClick={() => setPage(page - 1)}>السابق</button><span>صفحة {fmtNum(page + 1)} من {fmtNum(data.totalPages)} · {fmtNum(data.totalElements)} سؤال</span><button className="btn-ghost px-3 py-1" disabled={page >= data.totalPages - 1} onClick={() => setPage(page + 1)}>التالي</button></div>}
    </div>
    <div className="min-w-0"><div className="mb-2 flex items-center justify-between"><p className="text-xs font-bold text-ink-500">أسئلة الامتحان ({selected.length})</p><span className="chip bg-brand-50 text-brand-700">{total} درجة</span></div>
      <div className="space-y-2">{selected.map((s, i) => <div key={s.id} className="rounded-xl border border-brand-100 bg-brand-50/40 p-2.5"><div className="flex items-start gap-2"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-600 text-[11px] font-extrabold text-white">{i + 1}</span><p className="min-w-0 flex-1 text-sm font-semibold leading-6">{s.stem}</p></div><div className="mt-2 flex items-center gap-1"><label className="flex items-center gap-1 text-[11px] text-ink-500">الدرجة<input type="number" min="0.5" step="0.5" className="input w-16 px-2 py-1 text-xs" value={s.pointsOverride ?? s.points} disabled={frozen} onChange={e => setSelected(selected.map((x, xi) => xi === i ? { ...x, pointsOverride: Number(e.target.value) === x.points ? null : Number(e.target.value) } : x))} /></label><span className="flex-1" /><button type="button" aria-label="لأعلى" disabled={i === 0 || frozen} onClick={() => move(i, -1)} className="rounded p-1 text-ink-400 hover:bg-white disabled:opacity-30"><ArrowUp size={14} /></button><button type="button" aria-label="لأسفل" disabled={i === selected.length - 1 || frozen} onClick={() => move(i, 1)} className="rounded p-1 text-ink-400 hover:bg-white disabled:opacity-30"><ArrowDown size={14} /></button><button type="button" aria-label="إزالة" disabled={frozen} onClick={() => setSelected(selected.filter((_, xi) => xi !== i))} className="rounded p-1 text-ink-400 hover:text-rose-600"><Trash2 size={14} /></button></div></div>)}{!selected.length && <EmptyState compact topic="exams" title="أضف أسئلة من البنك" />}</div>
    </div>
  </div>
}
