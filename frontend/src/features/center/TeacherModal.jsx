import { useCallback, useState } from 'react'
import { GraduationCap } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton } from './centerUi'
import ExistingTeacherRequestForm from '../platform-subscriptions/components/ExistingTeacherRequestForm'
import { CENTER_MEMBERSHIP_CAPABILITIES } from '../platform-subscriptions/membership'
import { SegmentedTabs } from '../platform-subscriptions/components/ApplicationPrimitives'

/** The add-teacher dialog's two ways in (design 23): the existing form, or a request to a teacher already on Droos. */
const ADD_TEACHER_TABS = [
  { key: 'new', label: 'مدرس جديد', id: 'add-teacher-tab-new', panelId: 'add-teacher-panel-new' },
  { key: 'existing', label: 'مدرس موجود على دروس', id: 'add-teacher-tab-existing', panelId: 'add-teacher-panel-existing' },
]

export default function TeacherModal({ teacher, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: teacher.name || '', subject: teacher.subject || '', phone: teacher.phone || '', centerPercent: teacher.centerPercent ?? 0,
  })
  // Adding (not editing) offers a second tab for a teacher already registered on Droos; the form below is unchanged.
  const [tab, setTab] = useState('new')
  // Joining a teacher who already has a Droos account waits for the joining rules, so the choice is not offered yet.
  const adding = !teacher.id && CENTER_MEMBERSHIP_CAPABILITIES.canRequestMembership
  const existing = adding && tab === 'existing'
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = useAction(useCallback((body) => (teacher.id ? api.put(`/center/teachers/${teacher.id}`, body) : api.post('/center/teachers', body)), [teacher.id]))

  const submit = async (e) => {
    e.preventDefault()
    const res = await save.run({ ...form, centerPercent: Number(form.centerPercent) || 0 })
    if (res) onSaved(teacher.id ? 'اتحفظت بيانات المدرس' : `اتضاف ${form.name} — اعمله مجموعاته دلوقتي`)
  }

  const newTeacherForm = (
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
  )

  return (
    <Modal open onClose={onClose} title={teacher.id ? `تعديل ${teacher.name}` : existing ? 'إضافة مدرس موجود على دروس' : 'مدرس جديد'} icon={GraduationCap}
      footer={existing ? undefined : <SubmitButton form="center-teacher-form" pending={save.pending} className="w-full sm:w-auto">حفظ</SubmitButton>}>
      {adding && <div className="mb-4"><SegmentedTabs tabs={ADD_TEACHER_TABS} value={tab} onChange={setTab} label="طريقة إضافة المدرس" /></div>}
      {!adding && newTeacherForm}
      {adding && !existing && <div id="add-teacher-panel-new" role="tabpanel" aria-labelledby="add-teacher-tab-new">{newTeacherForm}</div>}
      {existing && (
        <div id="add-teacher-panel-existing" role="tabpanel" aria-labelledby="add-teacher-tab-existing">
          <ExistingTeacherRequestForm lookup={null} seats={null} />
        </div>
      )}
    </Modal>
  )
}
