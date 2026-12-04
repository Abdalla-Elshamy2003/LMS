import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Ltr, Notice, PendingButton } from '../_shared'
import { DEFAULT_PLACEHOLDERS, PLACEHOLDERS, TRIGGERS, blankRule, ruleBody, ruleToForm } from './rules.config'

const CHECK_LABEL = 'flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700'

/** Creates a notification rule, or edits `rule` when one is passed. */
export default function RuleModal({ rule, onClose, onSaved }) {
  const isEdit = Boolean(rule)
  const [form, setForm] = useState(() => (rule ? ruleToForm(rule) : blankRule()))
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const save = useAction(
    () => (isEdit ? api.put(`/notifications/rules/${rule.id}`, ruleBody(form)) : api.post('/notifications/rules', ruleBody(form))),
    { onSuccess: onSaved },
  )
  const placeholders = PLACEHOLDERS[form.triggerType] || DEFAULT_PLACEHOLDERS

  return (
    <Modal open onClose={onClose} title={isEdit ? 'تعديل القاعدة' : 'قاعدة تنبيه جديدة'} icon={SlidersHorizontal} wide
      footer={(
        <>
          <PendingButton form="rule-form" pending={save.pending} disabled={!form.name}>حفظ القاعدة</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="rule-form" onSubmit={(e) => { e.preventDefault(); save.run() }} className="space-y-4">
        <Field label="اسم القاعدة" required>
          {(p) => <input {...p} className="input" value={form.name} onChange={set('name')} placeholder="مثال: تنبيه الغياب" />}
        </Field>
        <Field label="الشرط (المُشغّل)">
          {(p) => (
            <select {...p} className="input" value={form.triggerType} onChange={set('triggerType')}>
              {Object.entries(TRIGGERS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الحد (اختياري)">
            {(p) => <input {...p} type="number" className="input" value={form.threshold} onChange={set('threshold')} placeholder="مثال: 50" />}
          </Field>
          <Field label="القنوات">
            {(p) => <input {...p} dir="ltr" className="input" value={form.channels} onChange={set('channels')} />}
          </Field>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <label className={CHECK_LABEL}><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.notifyParent} onChange={set('notifyParent')} />إخطار ولي الأمر</label>
          <label className={CHECK_LABEL}><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.notifyTeacher} onChange={set('notifyTeacher')} />إخطار المدرس</label>
        </div>
        <Field label="نص الرسالة المخصّص (اختياري)"
          hint={<>اتركه فارغاً لاستخدام النص الافتراضي. المتغيرات المتاحة لهذا الشرط: <Ltr className="font-mono">{placeholders}</Ltr></>}>
          {(p) => <textarea {...p} className="input" rows={3} value={form.template} onChange={set('template')} />}
        </Field>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
