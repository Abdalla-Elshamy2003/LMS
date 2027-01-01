import { useState } from 'react'
import { Plus, UploadCloud, X } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { uploadVideo } from '../../lib/videoUpload'
import { Field, Modal } from '../../components/ui'

const MATERIAL_TYPES = [
  ['VIDEO', 'فيديو'], ['PDF', 'PDF'], ['PPT', 'عرض'], ['DOC', 'مستند'], ['IMAGE', 'صورة'], ['AUDIO', 'صوت'], ['LINK', 'رابط'],
]

const emptyRow = () => ({ type: 'VIDEO', title: '', description: '', url: '', file: null })

function MaterialRow({ row, index, removable, disabled, onChange, onRemove }) {
  return (
    <fieldset disabled={disabled} className="rounded-2xl border border-ink-200 p-4 disabled:opacity-70">
      <legend className="sr-only">عنصر {index + 1}</legend>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-bold text-ink-600">عنصر {index + 1} {row.saved ? '· تم الحفظ بنجاح' : ''}</span>
        {removable && (
          <button type="button" onClick={onRemove} aria-label={`إزالة العنصر ${index + 1}`}
            className="grid h-11 w-11 place-items-center rounded-full text-rose-600 transition hover:bg-rose-50"><X size={18} aria-hidden="true" /></button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="النوع">{(p) => (
          <select {...p} className="input" value={row.type} onChange={(e) => onChange({ type: e.target.value })}>
            {MATERIAL_TYPES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        )}</Field>
        <Field label="العنوان">{(p) => <input {...p} className="input" value={row.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="عنوان المادة" />}</Field>
      </div>
      <Field label="الوصف" className="mt-3">{(p) => <input {...p} className="input" value={row.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="وصف يظهر للطالب" />}</Field>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="رفع ملف">{(p) => <input {...p} type="file" className="input" onChange={(e) => onChange({ file: e.target.files[0] || null, fileKey: null })} />}</Field>
        <Field label="أو رابط خارجي / فيديو مشفر"
          hint={row.type === 'VIDEO' ? 'الفيديو اللي بترفعه هنا بيترفع على أجزاء (ينفع لحد 4 جيجا) وما بيتشافش غير من المشغّل المحمي للطالب المشترك، وبعد المعالجة بيتشغّل بث مشفّر بجودة على قد نت الطالب. أو حط رابط VdoCipher (https://player.vdocipher.com/v2/?video=…) لو المزود متفعّل من الإدارة.' : undefined}>
          {(p) => <input {...p} dir="ltr" className="input" value={row.url} onChange={(e) => onChange({ url: e.target.value })} placeholder="https://..." />}
        </Field>
      </div>
    </fieldset>
  )
}

/** Multi-item material uploader: a "+" adds rows so the teacher can upload several files at once. */
export default function AddMaterials({ lessonId, onClose, onSaved }) {
  const [rows, setRows] = useState([emptyRow()])
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [uploadPercent, setUploadPercent] = useState(0)

  const update = (i, patch) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const remove = (i) => setRows((rs) => rs.filter((_, idx) => idx !== i))

  const save = async () => {
    setSaving(true); setErr('')
    try {
      const pending = rows.filter(r => !r.saved)
      if (!pending.length || pending.some(r => !r.title.trim() || (!r.file && !r.url.trim() && !r.fileKey))) throw new Error('كل مادة محتاجة عنوان وملف أو رابط.')
      if (pending.some(r => r.url && !/^https?:\/\/[^\s]+$/i.test(r.url))) throw new Error('استخدم رابطاً صالحاً يبدأ بـ https:// أو http://')
      for (const r of rows) {
        if (r.saved) continue
        const rowIndex = rows.indexOf(r)
        // A video file goes straight to the video store in parts, and completing it adds it to the lesson.
        if (r.type === 'VIDEO' && r.file) {
          await uploadVideo({ lessonId, title: r.title.trim(), file: r.file, onProgress: setUploadPercent })
          update(rowIndex, { saved: true })
          continue
        }
        let fileKey = r.fileKey || null
        if (r.file && !fileKey) {
          const fd = new FormData(); fd.append('file', r.file); fd.append('folder', 'materials')
          const up = await api.post('/files/upload', fd, { onUploadProgress: e => setUploadPercent(Math.round(e.loaded / (e.total || e.loaded) * 100)) })
          fileKey = up.data.fileKey
          update(rowIndex, { fileKey })
        }
        await api.post(`/courses/lessons/${lessonId}/materials`, {
          type: r.type, title: r.title.trim(), description: r.description, url: r.url || null, fileKey, sizeBytes: r.file?.size || null,
        })
        update(rowIndex, { saved: true })
      }
      onSaved()
    } catch (e) { setErr(apiErrorMessage(e, e.message || 'تعذّر الرفع')) } finally { setSaving(false) }
  }

  return (
    <Modal open onClose={onClose} title="إضافة مواد (فيديو / ملفات / صور)" icon={UploadCloud} wide
      footer={(
        <>
          <button type="button" onClick={save} disabled={saving} className="btn-primary">{saving ? 'جارٍ الرفع...' : 'حفظ المواد'}</button>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <div className="space-y-4">
        {rows.map((r, i) => (
          <MaterialRow key={i} row={r} index={i} removable={rows.length > 1} disabled={saving || r.saved}
            onChange={(patch) => update(i, patch)} onRemove={() => remove(i)} />
        ))}
        <button type="button" disabled={saving} onClick={() => setRows((rs) => [...rs, emptyRow()])} className="btn-ghost w-full border border-dashed border-ink-300">
          <Plus size={16} aria-hidden="true" /> إضافة عنصر آخر
        </button>
        {saving && (
          <div role="status">
            <p className="mb-2 text-xs font-semibold text-brand-700">جارٍ رفع وحفظ المواد · {uploadPercent}٪</p>
            <div className="h-2 overflow-hidden rounded-full bg-brand-50"><div className="h-full bg-brand-600 transition-all" style={{ width: `${uploadPercent}%` }} /></div>
          </div>
        )}
        {err && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700">{err}</p>}
      </div>
    </Modal>
  )
}
