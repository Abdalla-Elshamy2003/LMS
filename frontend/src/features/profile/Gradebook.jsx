import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { catLabel } from './studentProfile.config'
import AddGradeForm from './AddGradeForm'

const percentOf = (g) => (g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0)

const COLUMNS = [
  { key: 'title', header: 'البند', primary: true, cell: (g) => <span className="font-semibold text-ink-800">{g.title}</span> },
  { key: 'category', header: 'النوع', cell: (g) => <Tag>{catLabel(g.category)}</Tag> },
  { key: 'score', header: 'الدرجة', cell: (g) => <b className="text-ink-900"><bdi dir="ltr">{g.score} / {g.maxScore}</bdi></b> },
  {
    key: 'percent', header: 'النسبة', sortable: true, sortValue: percentOf,
    cell: (g) => <span className={`font-bold ${percentOf(g) >= 60 ? 'text-emerald-700' : 'text-rose-700'}`}>{percentOf(g)}٪</span>,
  },
]

/** The student's recorded grades, with the hand-entry form for staff who may grade. */
export default function Gradebook({ grades, studentId, canGrade, onSaved }) {
  const [adding, setAdding] = useState(false)
  const items = grades?.items || []
  return (
    <section className="space-y-3" aria-labelledby="gradebook-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="gradebook-title" className="section-title">سجل الدرجات</h2>
        <div className="flex flex-wrap items-center gap-2">
          {grades && <Tag tone="brand">المعدل: {Math.round(grades.overallPercent)}٪</Tag>}
          {canGrade && !adding && <button type="button" onClick={() => setAdding(true)} className="btn-soft btn-sm"><Plus size={15} aria-hidden="true" />أضف درجة</button>}
        </div>
      </div>
      {canGrade && adding && (
        <div className="card p-4 sm:p-5">
          <AddGradeForm studentId={studentId} onCancel={() => setAdding(false)}
            onSaved={async () => { setAdding(false); await onSaved() }} />
        </div>
      )}
      <DataTable caption="سجل الدرجات" columns={COLUMNS} rows={items} topic="exams" pageSize={20} maxHeight={null}
        empty={{ title: 'لا توجد درجات بعد', hint: 'درجات الامتحانات والواجبات والتقييمات اليدوية ستظهر هنا.' }} />
    </section>
  )
}
