import { useState } from 'react'
import { Tag as TagIcon, X } from 'lucide-react'
import api from '../../lib/api'
import { fmtMoney } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Field, Section } from '../../components/ui'
import { Ltr, Notice, PendingButton } from '../_shared'

/**
 * Puts a discount on one course (the price follows everywhere, checkout included) and hands the discounted course
 * back through `onApplied` so the page can draft the announcement. Removing a discount is the same call with 0.
 */
export default function CourseDiscount({ courses, onChanged, onApplied }) {
  const [courseId, setCourseId] = useState('')
  const [percent, setPercent] = useState(20)
  const apply = useAction((id, value) => api.put(`/courses/${id}/discount`, { discountPercent: value }), {
    onSuccess: (course, _id, value) => {
      onChanged(course)
      if (value > 0) { onApplied(course, value); setCourseId('') }
    },
  })
  const discounted = courses.filter((c) => c.discountPercent > 0)
  const submit = (e) => { e.preventDefault(); apply.run(Number(courseId), percent) }

  return (
    <Section title="خصم على كورس" description="اختر كورساً ونسبة الخصم. السعر هيتحسب تلقائياً في كل مكان وفي الدفع." className="lg:col-span-2">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-[1fr_6.5rem] gap-3">
          <Field label="الكورس">
            {(p) => (
              <select {...p} className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                <option value="">اختر كورساً</option>
                {courses.filter((c) => Number(c.price) > 0).map((c) => <option key={c.id} value={c.id}>{c.title} ({fmtMoney(c.price)})</option>)}
              </select>
            )}
          </Field>
          <Field label="الخصم ٪">
            {(p) => <input {...p} type="number" min={1} max={99} className="input" value={percent} onChange={(e) => setPercent(Number(e.target.value))} />}
          </Field>
        </div>
        <Notice tone="danger">{apply.error}</Notice>
        <PendingButton pending={apply.pending} disabled={!courseId} icon={TagIcon} className="btn-primary w-full">تطبيق الخصم وتجهيز إعلان</PendingButton>
      </form>

      {discounted.length > 0 && (
        <div className="mt-5 border-t border-ink-200 pt-4">
          <h4 className="text-sm font-semibold text-ink-700">كورسات عليها خصم حالياً</h4>
          <ul className="mt-1 divide-y divide-ink-100">
            {discounted.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span className="min-w-0 truncate font-semibold text-ink-900">{c.title}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <del className="text-xs text-ink-600"><Ltr>{fmtMoney(c.price)}</Ltr></del>
                  <Ltr className="font-bold text-amber-800">{fmtMoney(c.finalPrice)}</Ltr>
                  <button type="button" disabled={apply.pending} onClick={() => apply.run(c.id, 0)} aria-label={`إلغاء خصم ${c.title}`}
                    className="grid h-11 w-11 place-items-center rounded-full text-ink-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50">
                    <X size={16} aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}
