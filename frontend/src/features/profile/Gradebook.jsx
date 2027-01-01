import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { fmtRate, fmtScore } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { ConfirmDialog, DataTable, Notice } from '../_shared'
import { catLabel } from './studentProfile.config'
import AddGradeForm from './AddGradeForm'

const percentOf = (g) => (g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0)

const COLUMNS = [
  { key: 'title', header: 'البند', primary: true, cell: (g) => <span className="font-semibold text-ink-800">{g.title}</span> },
  { key: 'category', header: 'النوع', cell: (g) => <Tag>{catLabel(g.category)}</Tag> },
  { key: 'score', header: 'الدرجة', cell: (g) => <b className="text-ink-900"><bdi dir="ltr">{fmtScore(g.score)} / {fmtScore(g.maxScore)}</bdi></b> },
  {
    key: 'percent', header: 'النسبة', sortable: true, sortValue: percentOf,
    cell: (g) => <span className={`font-bold ${percentOf(g) >= 60 ? 'text-emerald-700' : 'text-rose-700'}`}>{percentOf(g).toLocaleString('ar-EG')}٪</span>,
  },
]

/** The student's recorded grades. Staff who may grade add marks by hand, and may remove only those. */
export default function Gradebook({ grades, studentId, canGrade, onSaved }) {
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState(null)
  const [message, setMessage] = useState('')
  const remove = useAction((g) => api.delete(`/gradebook/grades/${g.id}`), {
    onSuccess: () => { setRemoving(null); setMessage('الدرجة اتمسحت والمعدل اتحدّث'); onSaved() },
  })
  const items = grades?.items || []
  return (
    <section className="space-y-3" aria-labelledby="gradebook-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="gradebook-title" className="section-title">سجل الدرجات</h2>
        <div className="flex flex-wrap items-center gap-2">
          {grades && <Tag tone="brand">{grades.overallPercent == null ? 'لسه مفيش معدل' : `المعدل: ${fmtRate(grades.overallPercent)}`}</Tag>}
          {canGrade && !adding && <button type="button" onClick={() => { setAdding(true); setMessage('') }} className="btn-soft"><Plus size={15} aria-hidden="true" />أضف درجة</button>}
        </div>
      </div>
      <Notice tone="success">{message}</Notice>
      {canGrade && adding && (
        <div className="card p-4 sm:p-5">
          <AddGradeForm studentId={studentId} onCancel={() => setAdding(false)}
            onSaved={() => { setAdding(false); setMessage('الدرجة اتسجلت والمعدل اتحدّث'); onSaved() }} />
        </div>
      )}
      <DataTable caption="سجل الدرجات" columns={COLUMNS} rows={items} topic="exams" pageSize={20} maxHeight={null}
        rowActions={canGrade ? (g) => [{
          label: 'امسح الدرجة', icon: Trash2, danger: true, hidden: g.sourceType !== 'MANUAL',
          onClick: () => { remove.clearError(); setMessage(''); setRemoving(g) },
        }] : undefined}
        actionsLabel={(g) => `خيارات ${g.title}`}
        empty={{ title: 'لا توجد درجات بعد', hint: 'درجات الامتحانات والواجبات والتقييمات اليدوية ستظهر هنا.' }} />
      {removing && (
        <ConfirmDialog title={`تمسح درجة «${removing.title}»؟`} confirmLabel="امسح الدرجة" pending={remove.pending} error={remove.error}
          onConfirm={() => remove.run(removing)} onClose={() => setRemoving(null)}>
          <p>الدرجة هتتشال من السجل، ومعدل الطالب هيتحسب من غيرها.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
