import { useCallback, useState } from 'react'
import { GraduationCap } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton } from './centerUi'

export default function TeacherModal({ teacher, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: teacher.name || '', subject: teacher.subject || '', phone: teacher.phone || '', centerPercent: teacher.centerPercent ?? 0,
  })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = useAction(useCallback((body) => (teacher.id ? api.put(`/center/teachers/${teacher.id}`, body) : api.post('/center/teachers', body)), [teacher.id]))

  const submit = async (e) => {
    e.preventDefault()
    const res = await save.run({ ...form, centerPercent: Number(form.centerPercent) || 0 })
    if (res) onSaved(teacher.id ? 'اتحفظت بيانات المدرس' : `اتضاف ${form.name} — اعمله مجموعاته دلوقتي`)
  }

  return (
    <Modal open onClose={onClose} title={teacher.id ? `تعديل ${teacher.name}` : 'مدرس جديد'} icon={GraduationCap}
      footer={<SubmitButton form="center-teacher-form" pending={save.pending} className="w-full sm:w-auto">حفظ</SubmitButton>}>
      <form id="center-teacher-form" onSubmit={submit} className="space-y-4">
        <Field label="اسم المدرس" required>{(p) => <input {...p} className="input" value={form.name} onChange={set('name')} placeholder="مستر أحمد علي" />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="المادة" required>{(p) => <input {...p} className="input" value={form.subject} onChange={set('subject')} placeholder="الفيزياء" />}</Field>
          <Field label="الموبايل">{(p) => <input {...p} dir="ltr" type="tel" inputMode="tel" className="input" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" />}</Field>
        </div>
        <Field label="نسبة السنتر من الحصة ٪" hint="بتتحسب من اللي اتحصّل فعلاً في الحسابات. سيبها ٠ لو السنتر بياخد إيجار ثابت.">
          {(p) => <input {...p} type="number" min="0" max="100" inputMode="numeric" className="input" value={form.centerPercent} onChange={set('centerPercent')} />}
        </Field>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}
