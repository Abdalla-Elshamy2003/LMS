import { useState } from 'react'
import { FilePlus2, Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { CourseSelect, FilterChips, Money, Notice, PendingButton, StudentPicker } from '../_shared'
import { addMonths, invoiceBody, invoiceProblems, owed, split } from './invoiceDraft'

const PLANS = [{ value: 'once', label: 'دفعة واحدة' }, { value: 'installments', label: 'أقساط' }]
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })

/** A bill for one student: what for, how much, and when it is due — at once or in installments. */
export default function NewInvoiceModal({ courses, onClose, onSaved }) {
  const [form, setForm] = useState({ student: null, courseId: '', title: '', total: '', discount: '', plan: 'once', dueDate: today(), installments: [] })
  const [count, setCount] = useState(3)
  const [errors, setErrors] = useState({})
  const save = useAction((body) => api.post('/payments/invoices', body), { onSuccess: (d) => onSaved(d.invoice) })
  const change = (patch) => { setForm((f) => ({ ...f, ...patch })); setErrors({}) }
  const set = (k) => (e) => change({ [k]: e.target.value })
  const due = owed(form)
  const rows = form.installments
  const setRow = (i, patch) => change({ installments: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const divide = (n) => due && change({ installments: split(due, n, form.dueDate || today()) })

  const submit = (e) => {
    e.preventDefault()
    const found = invoiceProblems(form)
    setErrors(found)
    if (Object.keys(found).length === 0) save.run(invoiceBody(form))
  }

  return (
    <Modal open onClose={onClose} title="فاتورة جديدة" icon={FilePlus2} wide
      footer={(
        <>
          <PendingButton form="new-invoice" pending={save.pending}>احفظ الفاتورة</PendingButton>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      <form id="new-invoice" onSubmit={submit} className="space-y-4" noValidate>
        <StudentPicker value={form.student} onChange={(student) => change({ student })} error={errors.student} />
        <div className="grid gap-4 sm:grid-cols-2">
          <CourseSelect courses={courses} value={form.courseId} onChange={(courseId) => change({ courseId })} label="الكورس (اختياري)" allLabel="من غير كورس" />
          <Field label="البيان" error={errors.title}>
            {(p) => <input {...p} className="input" maxLength={200} value={form.title} onChange={set('title')} placeholder="مصاريف الترم الأول" />}
          </Field>
          <Field label="الإجمالي (ج.م)" required error={errors.total}>
            {(p) => <input {...p} type="number" min="0" step="any" inputMode="decimal" dir="ltr" className="input" value={form.total} onChange={set('total')} />}
          </Field>
          <Field label="الخصم (ج.م)" error={errors.discount}>
            {(p) => <input {...p} type="number" min="0" step="any" inputMode="decimal" dir="ltr" className="input" value={form.discount} onChange={set('discount')} placeholder="0" />}
          </Field>
        </div>
        {due !== null && <p className="text-sm text-ink-700">المطلوب من الطالب: <Money value={due} className="font-bold text-ink-900" /></p>}

        <FilterChips label="طريقة السداد" value={form.plan} onChange={(plan) => change({ plan })} options={PLANS} />
        <Field label={form.plan === 'once' ? 'آخر ميعاد للدفع' : 'ميعاد أول قسط'} className="sm:max-w-xs">
          {(p) => <input {...p} type="date" className="input" value={form.dueDate} onChange={set('dueDate')} />}
        </Field>

        {form.plan === 'installments' && (
          <div role="group" aria-label="الأقساط" className="space-y-3 border-t border-ink-200 pt-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="عدد الأقساط" className="w-28">
                {(p) => <input {...p} type="number" min="1" max="24" className="input" value={count} onChange={(e) => setCount(e.target.value)} />}
              </Field>
              <button type="button" className="btn-soft" disabled={!due || !(count >= 1 && count <= 24)} onClick={() => divide(Math.floor(Number(count)))}>قسّم بالتساوي كل شهر</button>
            </div>
            <ul className="space-y-2">
              {rows.map((r, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <input type="number" min="0" step="any" inputMode="decimal" dir="ltr" className="input w-28" aria-label={`قيمة القسط ${fmtNum(i + 1)}`} value={r.amount} onChange={(e) => setRow(i, { amount: e.target.value })} />
                  <input type="date" className="input w-auto" aria-label={`ميعاد القسط ${fmtNum(i + 1)}`} value={r.dueDate} onChange={(e) => setRow(i, { dueDate: e.target.value })} />
                  <button type="button" aria-label={`شيل القسط ${fmtNum(i + 1)}`} onClick={() => change({ installments: rows.filter((_, j) => j !== i) })}
                    className="grid h-11 w-11 place-items-center rounded-full text-ink-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={16} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-ghost btn-sm" disabled={rows.length >= 24}
              onClick={() => change({ installments: [...rows, { amount: '', dueDate: rows.length ? addMonths(rows[rows.length - 1].dueDate || today(), 1) : form.dueDate || today() }] })}>
              <Plus size={14} aria-hidden="true" />قسط
            </button>
            {errors.installments && <p className="field-error" role="alert">{errors.installments}</p>}
          </div>
        )}
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
