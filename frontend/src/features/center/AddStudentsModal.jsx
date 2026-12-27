import { useCallback, useState } from 'react'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { groupLabel } from './centerData'
import { Money, Notice, Phone, SubmitButton } from './centerUi'
import { parseStudentLines } from './studentLines'
import StudentSheetImport from './StudentSheetImport'
import { num } from './centerUtils'

const PLACEHOLDER = 'علي محمود - 01012345678\nمنى سامي - 01111111111 - 01222222222\nيوسف خالد'

/** Add a whole group's students at once: one name per line with optional phones, or an Excel/CSV sheet. */
export default function AddStudentsModal({ groups, initialGroup, onClose, onAdded }) {
  const [picked, setGroup] = useState(initialGroup)
  // Falls back to the first group until one is picked (the list may arrive after the dialog opened from a link).
  const group = picked && groups.some((g) => String(g.id) === picked) ? picked : String(groups[0]?.id || '')
  const [text, setText] = useState('')
  const [sheet, setSheet] = useState(null)
  const [emptyError, setEmptyError] = useState('')
  const rows = sheet ? sheet.rows : parseStudentLines(text)
  const blocked = Boolean(sheet?.errors.length)
  const chosen = groups.find((g) => String(g.id) === group)
  const save = useAction(useCallback((body) => api.post('/center/students', body), []), { onSuccess: onAdded })

  const submit = (e) => {
    e.preventDefault()
    if (!rows.length) { setEmptyError('اكتب اسم طالب واحد على الأقل'); return }
    if (blocked) return
    setEmptyError('')
    save.run({ groupId: Number(group), students: rows.map(({ name, phone, parentPhone }) => ({ name, phone, parentPhone })) })
  }
  const error = emptyError || save.error

  return (
    <Modal open onClose={onClose} title="إضافة طلاب لمجموعة" icon={UserPlus} wide
      footer={(
        <SubmitButton form="center-add-students-form" pending={save.pending} disabled={!group || blocked} className="w-full sm:w-auto">
          <UserPlus size={17} aria-hidden="true" /> ضيف {rows.length ? num(rows.length) : ''} طالب
        </SubmitButton>
      )}>
      <form id="center-add-students-form" onSubmit={submit} className="space-y-4">
        <div>
          <Field label="المجموعة">
            {(p) => (
              <select {...p} className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
                {groups.map((g) => <option key={g.id} value={g.id}>{groupLabel(g)}</option>)}
              </select>
            )}
          </Field>
          {chosen && <p className="field-hint">سعر الحصة <Money value={chosen.sessionPrice} />{chosen.room ? ` · ${chosen.room}` : ''}{chosen.grade ? ` · ${chosen.grade}` : ''}</p>}
        </div>
        <StudentSheetImport sheet={sheet} onChange={(next) => { setSheet(next); setEmptyError('') }} />
        {!sheet && (
          <Field label="أو اكتب أسماء الطلاب — اسم في كل سطر" hint="اختياري: بعد الاسم حط شرطة وموبايل الطالب، وبعده موبايل ولي الأمر.">
            {(p) => <textarea {...p} rows={9} className="input leading-8" value={text} onChange={(e) => setText(e.target.value)} placeholder={PLACEHOLDER} />}
          </Field>
        )}
        {rows.length > 0 && (
          <ul aria-label="الطلاب اللي هيتضافوا" className="space-y-1 rounded-2xl bg-ink-50 p-3 text-xs text-ink-700">
            {rows.map((r, i) => (
              <li key={i}>{r.line && <span className="tabular text-ink-400">صف {num(r.line)} · </span>}<b className="font-semibold text-ink-900">{r.name}</b>{r.phone && <> · <Phone value={r.phone} /></>}{r.parentPhone && <> · <Phone value={r.parentPhone} /></>}</li>
            ))}
          </ul>
        )}
        {error && <Notice tone="danger">{error}</Notice>}
      </form>
    </Modal>
  )
}
