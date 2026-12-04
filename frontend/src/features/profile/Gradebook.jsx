import { useState } from 'react'
import { ClipboardCheck, Plus } from 'lucide-react'
import { EmptyState, Section, Tag } from '../../components/ui'
import { catLabel } from './studentProfile.config'
import AddGradeForm from './AddGradeForm'

/** The student's recorded grades, with the hand-entry form for staff who may grade. */
export default function Gradebook({ grades, studentId, canGrade, onSaved }) {
  const [adding, setAdding] = useState(false)
  const items = grades?.items || []
  return (
    <Section title="سجل الدرجات" action={(
      <div className="flex flex-wrap items-center gap-2">
        {grades && <Tag tone="brand">المعدل: {Math.round(grades.overallPercent)}٪</Tag>}
        {canGrade && !adding && <button type="button" onClick={() => setAdding(true)} className="btn-soft btn-sm"><Plus size={15} aria-hidden="true" />أضف درجة</button>}
      </div>
    )}>
      {canGrade && adding && (
        <AddGradeForm studentId={studentId} onCancel={() => setAdding(false)}
          onSaved={async () => { setAdding(false); await onSaved() }} />
      )}
      {items.length === 0 ? <EmptyState icon={ClipboardCheck} title="لا توجد درجات بعد" hint="درجات الامتحانات والواجبات والتقييمات اليدوية ستظهر هنا." /> : (
        <div role="region" aria-label="سجل الدرجات" tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-start text-ink-600">
                <th scope="col" className="pb-3 text-start font-semibold">البند</th>
                <th scope="col" className="pb-3 text-start font-semibold">النوع</th>
                <th scope="col" className="pb-3 text-start font-semibold">الدرجة</th>
                <th scope="col" className="pb-3 text-start font-semibold">النسبة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {items.map((g) => {
                const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0
                return (
                  <tr key={g.id}>
                    <td className="py-3 pe-3 font-semibold text-ink-800">{g.title}</td>
                    <td className="py-3 pe-3"><Tag>{catLabel(g.category)}</Tag></td>
                    <td className="py-3 pe-3 font-bold text-ink-900"><bdi dir="ltr">{g.score} / {g.maxScore}</bdi></td>
                    <td className="py-3"><span className={`font-bold ${pct >= 60 ? 'text-emerald-700' : 'text-rose-700'}`}>{pct}٪</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}
