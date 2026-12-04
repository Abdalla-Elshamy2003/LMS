import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import api from '../../lib/api'
import { SCHOOL_YEARS } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'

/** Opens a subscription for a school year the teacher has no courses in yet. */
export default function AddYearModal({ existing, onClose, onSaved }) {
  const taken = new Set(existing.map((p) => p.year))
  const [year, setYear] = useState(''), [subject, setSubject] = useState('')
  const [yearError, setYearError] = useState('')
  const save = useAction(() => api.put('/plans', { year, subject: subject.trim() || null, months: 2 }), { onSuccess: onSaved })

  const submit = (e) => {
    e.preventDefault()
    if (!year) { setYearError('اختار السنة'); return }
    save.run()
  }

  return (
    <Modal open onClose={onClose} title="اشتراك لسنة تانية" icon={CalendarPlus}
      footer={<PendingButton form="add-year-form" pending={save.pending} className="btn-primary">إضافة</PendingButton>}>
      <form id="add-year-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="السنة الدراسية" required error={yearError}>
          {(p) => (
            <select {...p} className="input" value={year} onChange={(e) => { setYear(e.target.value); setYearError('') }}>
              <option value="">اختار السنة</option>
              {SCHOOL_YEARS.filter((y) => !taken.has(y)).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
        </Field>
        <Field label="المادة" hint="سيبها فاضية = مادتك">
          {(p) => <input {...p} className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />}
        </Field>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
