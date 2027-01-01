import { useState } from 'react'
import { ClipboardList, Paperclip } from 'lucide-react'
import api, { fileUrl } from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { toLocalInput } from '../../../lib/csv'
import { Modal } from '../../../components/ui'
import { CourseSelect } from '../../_shared'
import AttachmentPicker from '../../assessment/AttachmentPicker'
import RubricBuilder, { rubricTotal, serializeRubric } from '../../assessment/RubricBuilder'

/** Create or edit an assignment: instructions, dates, late policy and the marking rubric. */

export default function AssignmentForm({ courses, assignment, onClose, onSaved }) {
  const [form, setForm] = useState(() => assignment ? { courseId: String(assignment.courseId), title: assignment.title, description: assignment.description || '', deadline: toLocalInput(assignment.deadline), startAt: toLocalInput(assignment.startAt), maxScore: assignment.maxScore, allowLate: assignment.allowLate, latePenaltyPercent: assignment.latePenaltyPercent || 0 }
    : { courseId: courses.length === 1 ? String(courses[0].id) : '', title: '', description: '', deadline: '', startAt: '', maxScore: 20, allowLate: true, latePenaltyPercent: 0 })
  const [rubric, setRubric] = useState(() => (assignment?.rubric || []).map(c => ({ ...c, levels: c.levels || [] })))
  const [files, setFiles] = useState([]), [keepFile, setKeepFile] = useState(!!assignment?.fileKey), [uploadedKey, setUploadedKey] = useState(null), [saving, setSaving] = useState(false), [err, setErr] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const frozen = assignment && assignment.graded > 0
  const save = async () => {
    if (!form.courseId || !form.title.trim()) { setErr('اختر الكورس واكتب عنواناً'); return }
    if (!Number.isFinite(Number(form.maxScore)) || Number(form.maxScore) <= 0) { setErr('اكتب درجة عظمى أكبر من صفر'); return }
    const r = serializeRubric(rubric)
    if (r && Math.abs(rubricTotal(r) - Number(form.maxScore)) > 0.001) { setErr(`مجموع المعايير (${rubricTotal(r)}) لازم يساوي الدرجة العظمى (${form.maxScore})`); return }
    if (form.startAt && form.deadline && new Date(form.deadline) <= new Date(form.startAt)) { setErr('موعد التسليم يجب أن يأتي بعد فتح الواجب'); return }
    if (!assignment && form.deadline && new Date(form.deadline) <= new Date()) { setErr('موعد التسليم عدّى خلاص — اختار ميعاد جاي عشان الطلاب يلحقوا يسلّموا'); return }
    setSaving(true); setErr('')
    try {
      let fileKey = uploadedKey
      if (files[0] && !fileKey) { const fd = new FormData(); fd.append('file', files[0]); fd.append('folder', 'assignments'); fileKey = (await api.post('/files/upload', fd)).data.fileKey; setUploadedKey(fileKey) }
      const body = { title: form.title.trim(), description: form.description, deadline: form.deadline ? new Date(form.deadline).toISOString() : null, startAt: form.startAt ? new Date(form.startAt).toISOString() : null, maxScore: Number(form.maxScore), allowLate: form.allowLate, latePenaltyPercent: Number(form.latePenaltyPercent) || 0, rubric: r }
      if (assignment) await api.put(`/homework/assignments/${assignment.id}`, { ...body, fileKey: fileKey || null, clearFile: !fileKey && !keepFile, clearDeadline: !form.deadline, clearStart: !form.startAt, clearRubric: !r, ...(frozen ? { maxScore: null, rubric: null, clearRubric: null } : {}) })
      else await api.post('/homework/assignments', { ...body, courseId: Number(form.courseId), fileKey })
      onSaved()
    } catch (e) { setErr(apiErrorMessage(e, 'تعذّر حفظ الواجب')) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} icon={ClipboardList} tone="mint" title={assignment ? `تعديل · ${assignment.title}` : 'واجب جديد'} size="lg"
      footer={<><button onClick={save} disabled={saving} className="btn-primary">{saving ? 'جارٍ الحفظ...' : assignment ? 'حفظ التعديلات' : 'نشر الواجب'}</button><button onClick={onClose} className="btn-ghost">إلغاء</button></>}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <CourseSelect courses={assignment && !courses.some((c) => c.id === assignment.courseId) ? [...courses, { id: assignment.courseId, title: assignment.courseTitle }] : courses}
            value={form.courseId} onChange={(courseId) => setForm((f) => ({ ...f, courseId }))} allLabel="— اختر الكورس —" disabled={!!assignment} />
          <div><label className="label">عنوان الواجب</label><input aria-label="عنوان الواجب" dir="auto" className="input" value={form.title} onChange={set('title')} placeholder="ورقة تمارين 3" /></div>
          <div><label className="label">التعليمات</label><textarea aria-label="التعليمات" dir="auto" className="input" rows={4} value={form.description} onChange={set('description')} placeholder="ما المطلوب بالضبط؟ كيف يُسلَّم (صور، PDF، نص)؟" /></div>
          <div><label className="label">ملف الواجب (اختياري) — يظهر لكل طلاب الكورس</label>{assignment?.fileKey && keepFile && !files.length && <div className="mb-2 flex items-center gap-2 text-xs"><a className="btn-soft py-1.5" href={fileUrl(assignment.fileKey)} target="_blank" rel="noreferrer"><Paperclip size={13} /> الملف الحالي</a><button type="button" className="min-h-[36px] px-2 font-semibold text-rose-700 hover:underline" onClick={() => setKeepFile(false)}>إزالة</button></div>}<AttachmentPicker submission={false} disabled={saving} files={files} onChange={f => { setFiles(f); setUploadedKey(null) }} /></div>
        </div>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="label">يفتح في (اختياري)</label><input aria-label="يفتح في (اختياري)" type="datetime-local" className="input" value={form.startAt} onChange={set('startAt')} /></div><div><label className="label">الموعد النهائي</label><input aria-label="الموعد النهائي" type="datetime-local" className="input" value={form.deadline} onChange={set('deadline')} /></div></div>
          <p className="-mt-2 text-[11px] text-ink-500">بتوقيت جهازك. بدون موعد نهائي لا يُحتسب تأخير ولا يمكن رصد الغائبين.</p>
          <div className="grid grid-cols-2 gap-3"><div><label className="label">الدرجة العظمى</label><input aria-label="الدرجة العظمى" type="number" min="1" className="input" value={form.maxScore} onChange={set('maxScore')} disabled={frozen} /></div><div><label className="label">خصم التأخير (٪ لكل يوم)</label><input aria-label="خصم التأخير (٪ لكل يوم)" type="number" min="0" max="100" className="input" value={form.latePenaltyPercent} onChange={set('latePenaltyPercent')} disabled={!form.allowLate} /></div></div>
          <label className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={form.allowLate} onChange={e => setForm({ ...form, allowLate: e.target.checked })} /> قبول التسليم بعد الموعد (يُسجَّل متأخراً)</label>
          <RubricBuilder rubric={rubric} onChange={setRubric} maxScore={form.maxScore} disabled={frozen} />
          {frozen && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">اعتُمدت درجات في هذا الواجب؛ الدرجة العظمى والمعايير مجمّدة حفاظاً على اتساق سجل الدرجات.</p>}
        </div>
      </div>
      {err && <p role="alert" className="mt-4 rounded-2xl bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-600">{err}</p>}
    </Modal>
  )
}
