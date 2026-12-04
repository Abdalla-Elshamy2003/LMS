import { useCallback, useState } from 'react'
import { UserCog } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { groupLabel } from './centerData'
import { Notice, SubmitButton } from './centerUi'

export default function EditStudentModal({ student, groups, onClose, onSaved }) {
  const [form, setForm] = useState({ name: student.name, phone: student.phone || '', parentPhone: student.parentPhone || '', groupId: String(student.groupId) })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = useAction(useCallback((body) => api.put(`/center/students/${student.id}`, body), [student.id]), { onSuccess: onSaved })
  const submit = (e) => { e.preventDefault(); save.run({ ...form, groupId: Number(form.groupId) }) }
  const moved = form.groupId !== String(student.groupId)
  const options = groups.filter((g) => g.active || String(g.id) === String(student.groupId))

  return (
    <Modal open onClose={onClose} title={`تعديل ${student.name}`} icon={UserCog}
      footer={<SubmitButton form="center-student-form" pending={save.pending} className="w-full sm:w-auto">حفظ</SubmitButton>}>
      <form id="center-student-form" onSubmit={submit} className="space-y-4">
        <Field label="الاسم" required>{(p) => <input {...p} className="input" value={form.name} onChange={set('name')} />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="موبايل الطالب">{(p) => <input {...p} dir="ltr" type="tel" inputMode="tel" className="input" value={form.phone} onChange={set('phone')} />}</Field>
          <Field label="موبايل ولي الأمر">{(p) => <input {...p} dir="ltr" type="tel" inputMode="tel" className="input" value={form.parentPhone} onChange={set('parentPhone')} />}</Field>
        </div>
        <Field label="المجموعة">
          {(p) => (
            <select {...p} className="input" value={form.groupId} onChange={set('groupId')}>
              {options.map((g) => <option key={g.id} value={g.id}>{groupLabel(g)}</option>)}
            </select>
          )}
        </Field>
        {moved && <Notice tone="warning">نقل الطالب بيغيّر بيانات كارته — اطبعله كارت جديد.</Notice>}
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}
