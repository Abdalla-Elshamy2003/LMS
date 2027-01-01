import { useEffect, useState } from 'react'
import { CheckCircle2, Paperclip, AlertTriangle, ListChecks, Send, Upload } from 'lucide-react'
import api, { fileUrl } from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { useAuth } from '../../../lib/auth'
import { timeLeft } from '../../../lib/csv'
import { Modal } from '../../../components/ui'
import AttachmentPicker from '../../assessment/AttachmentPicker'

/** Hand in one assignment: the answer text is kept as a draft in this tab, files upload once, then a receipt is shown. */

export default function SubmitHomeworkModal({ assignment, onClose }) {
  const { user } = useAuth()
  const draftKey = 'manarah-homework-' + user.id + '-' + assignment.id
  const [text, setText] = useState(() => { try { return sessionStorage.getItem(draftKey) ?? assignment.myText ?? '' } catch { return assignment.myText || '' } })
  const [files, setFiles] = useState([]), [kept, setKept] = useState(() => assignment.myFiles?.length ? assignment.myFiles : assignment.myFileKey ? [{ fileKey: assignment.myFileKey, name: 'المرفق السابق', size: 0 }] : [])
  const [uploaded, setUploaded] = useState([]) // files uploaded but not yet confirmed (survive a failed save)
  const [saving, setSaving] = useState(false), [progress, setProgress] = useState(''), [err, setErr] = useState(''), [receipt, setReceipt] = useState(null)
  useEffect(() => { try { if (!receipt) sessionStorage.setItem(draftKey, text) } catch {} }, [text, draftKey, receipt])
  const left = assignment.deadline ? timeLeft(assignment.deadline) : null
  const submit = async () => {
    if (saving) return
    if (!text.trim() && !files.length && !kept.length) { setErr('أضف إجابتك أو ملفاً قبل التسليم'); return }
    setSaving(true); setErr('')
    try {
      const done = uploaded.filter(u => files.includes(u.local)) // a file removed after a failed try stays out
      for (let i = 0; i < files.length; i++) {
        const f = files[i]; if (done.some(u => u.local === f)) continue
        const fd = new FormData(); fd.append('file', f); fd.append('folder', 'submissions')
        let up
        try {
          up = await api.post('/files/upload', fd, { onUploadProgress: e => setProgress(`رفع ${i + 1} من ${files.length} · ${Math.round(e.loaded / (e.total || e.loaded) * 100)}٪`) })
        } catch (e) {
          // Say which file the server refused, so the student removes that one instead of guessing.
          const message = `الملف «${f.name}» اترفض: ${apiErrorMessage(e, 'تعذّر رفعه')} — شيله بعلامة ✕ وجرّب تاني.`
          throw Object.assign(new Error(message), { response: { data: { message } } })
        }
        done.push({ fileKey: up.data.fileKey, name: f.name, size: f.size, local: f }); setUploaded([...done])
      }
      setProgress('جارٍ تأكيد التسليم...')
      const { data } = await api.post('/homework/submit', { assignmentId: assignment.id, text: text.trim(), files: [...kept.map(k => ({ fileKey: k.fileKey, name: k.name, size: k.size })), ...done.map(({ fileKey, name, size }) => ({ fileKey, name, size }))] })
      setReceipt(data); try { sessionStorage.removeItem(draftKey) } catch {}
    } catch (e) { setErr(apiErrorMessage(e, 'تعذّر التسليم. إجابتك والملفات المرفوعة محفوظة للمحاولة مرة أخرى.')) }
    finally { setSaving(false); setProgress('') }
  }
  const footer = receipt
    ? <button onClick={onClose} className="btn-primary">العودة لواجباتي</button>
    : <><button onClick={submit} disabled={saving || (left?.late && !assignment.allowLate)} className="btn-primary"><Send size={15} /> {saving ? 'جارٍ التسليم...' : 'تأكيد تسليم الواجب'}</button><button disabled={saving} onClick={onClose} className="btn-ghost">أكمل لاحقاً</button></>
  return <Modal open wide icon={Upload} tone="mint" title={'تسليم · ' + assignment.title} onClose={() => !saving && onClose()} footer={footer}>
    {receipt ? <div className="py-6 text-center"><CheckCircle2 size={56} className="mx-auto text-emerald-600" /><h3 className="mt-4 text-xl font-extrabold">وصل واجبك بنجاح</h3><p className="mt-3 text-sm text-ink-500">رقم التسليم: {receipt.id} · {new Date(receipt.submittedAt).toLocaleString('ar-EG')}</p><p className="mt-2 text-sm text-ink-500">{receipt.files?.length ? `${receipt.files.length} ملف مرفق` : 'إجابة نصية'}{receipt.text && receipt.files?.length ? ' + إجابة نصية' : ''}</p><p className="mt-3 text-sm">{receipt.status === 'LATE' ? `تم قبول التسليم وتسجيله متأخراً${assignment.latePenaltyPercent ? ` (قد يُطبَّق خصم ${assignment.latePenaltyPercent}٪ لكل يوم تأخير)` : ''}.` : 'واجبك الآن بانتظار تصحيح المدرس. ستصلك درجتك وملاحظاته هنا.'}</p></div> : <div className="space-y-4">
      <div className="rounded-2xl bg-ink-50 p-4"><p className="text-sm font-bold">المطلوب منك</p><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-600">{assignment.description || 'أجب عن أسئلة الواجب وأرفق خطوات الحل.'}</p><p className="mt-2 text-xs text-ink-500">الدرجة: {assignment.maxScore} · الموعد: {assignment.deadline ? new Date(assignment.deadline).toLocaleString('ar-EG') : 'بدون موعد نهائي'}</p>{assignment.fileKey && <a className="btn-soft mt-3" href={fileUrl(assignment.fileKey)} target="_blank" rel="noreferrer"><Paperclip size={15} /> ملف الأسئلة</a>}</div>
      {assignment.rubric?.length > 0 && <div className="rounded-2xl border border-brand-100 p-4"><p className="inline-flex items-center gap-1.5 text-sm font-bold"><ListChecks size={16} className="text-brand-600" /> كيف سيُصحَّح واجبك</p><ul className="mt-2 space-y-1 text-xs leading-6 text-ink-600">{assignment.rubric.map(c => <li key={c.id} className="flex justify-between gap-2"><span>{c.title}{c.description ? <span className="text-ink-500"> · {c.description}</span> : ''}</span><b className="shrink-0">{c.maxPoints}</b></li>)}</ul></div>}
      {assignment.myStatus === 'RETURNED' && assignment.myFeedback && <p className="rounded-xl bg-grape-50 p-3 text-sm leading-7 text-grape-900"><b>مدرسك طلب تعديل:</b> {assignment.myFeedback}</p>}
      {left?.late && <p className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800"><AlertTriangle size={13} className="inline" /> انتهى الموعد منذ {left.text}. {assignment.allowLate ? `التسليم مقبول ويُسجَّل متأخراً${assignment.latePenaltyPercent ? ` مع خصم ${assignment.latePenaltyPercent}٪ من الدرجة لكل يوم تأخير` : ''}.` : 'هذا الواجب لا يقبل التسليم المتأخر.'}</p>}
      <label className="block text-sm font-bold">إجابتك<textarea dir="auto" disabled={saving} maxLength={50000} className="input mt-2 leading-8" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder="اكتب الحل هنا، أو أرفقه كصور/ملف بالأسفل" /></label>
      <AttachmentPicker disabled={saving} files={files} onChange={setFiles} kept={kept} onRemoveKept={k => setKept(kept.filter(x => x.fileKey !== k))} />
      <p className="text-xs leading-6 text-ink-500">النص يُحفظ مؤقتاً في علامة التبويب دي. التسليم الجديد يستبدل السابق قبل التصحيح، ويصلك رقم استلام فور وصوله.</p>
      {saving && <p role="status" className="text-sm text-brand-700">{progress || 'جارٍ التسليم...'}</p>}
      {err && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</p>}
    </div>}
  </Modal>
}
