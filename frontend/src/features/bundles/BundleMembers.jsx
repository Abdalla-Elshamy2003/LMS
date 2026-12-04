import { ArrowDown, ArrowUp, Trash2, UserPlus } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { Card, Field } from '../../components/ui'
import ImageUpload from '../../components/ImageUpload'

const ICON_BUTTON = 'btn-ghost h-11 w-11 !px-0'

/**
 * The package's teachers, in the order the package page shows them. Linking a teacher to their space lets the page
 * show their videos and send students to their courses; an unlinked teacher appears as "coming soon".
 */
export default function BundleMembers({ members, academies, onAdd, onChange, onLink, onMove, onRemove }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title">مدرسين الباقة ({fmtNum(members.length)})</h2>
        <button type="button" className="btn-soft" onClick={onAdd}><UserPlus size={16} aria-hidden="true" />إضافة مدرس</button>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed text-ink-600">
        اربط كل مدرس بصفحته عشان فيديوهاته تظهر في الباقة والطالب يدخل على كورساته. لو المدرس لسه ملوش صفحة، سيبه من غير ربط
        وهيظهر «صفحة المدرس قريباً». الاسم لو فاضي بيتاخد من صفحة المدرس.
      </p>
      {members.map((m, i) => {
        const position = fmtNum(i + 1)
        return (
          <Card key={i} role="group" aria-label={`مدرس ${position}`} mark ink="grape" padding="p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-ink-900">مدرس {position}</h3>
              <div className="flex gap-1">
                <button type="button" className={ICON_BUTTON} disabled={i === 0} onClick={() => onMove(i, -1)} aria-label={`حرّك مدرس ${position} لفوق`}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" className={ICON_BUTTON} disabled={i === members.length - 1} onClick={() => onMove(i, 1)} aria-label={`حرّك مدرس ${position} لتحت`}><ArrowDown size={16} aria-hidden="true" /></button>
                <button type="button" className={`${ICON_BUTTON} text-rose-700`} disabled={members.length === 1} onClick={() => onRemove(i)} aria-label={`إزالة مدرس ${position}`}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="صفحة المدرس">
                {(p) => (
                  <select {...p} className="input" value={m.academyId ?? ''} onChange={(e) => onLink(i, e.target.value)}>
                    <option value="">بدون ربط (قريباً)</option>
                    {academies.map((a) => <option key={a.id} value={a.id}>{a.name} — {a.subject}{a.published ? '' : ' (غير منشورة)'}</option>)}
                  </select>
                )}
              </Field>
              <Field label="المادة">
                {(p) => <input {...p} className="input" value={m.subject} onChange={(e) => onChange(i, { subject: e.target.value })} placeholder="الفيزياء" />}
              </Field>
              <Field label="الاسم الظاهر (اختياري)">
                {(p) => <input {...p} className="input" value={m.displayName} onChange={(e) => onChange(i, { displayName: e.target.value })} placeholder="مستر ..." />}
              </Field>
              <Field label="فيديو تعريفي (اختياري)">
                {(p) => <input {...p} className="input" dir="ltr" value={m.introVideoUrl} onChange={(e) => onChange(i, { introVideoUrl: e.target.value })} placeholder="https://youtu.be/..." />}
              </Field>
            </div>
            <div className="mt-4">
              <p className="label">صورة المدرس في الباقة <span className="font-normal text-ink-600">(لو فاضية بتتاخد صورة صفحته)</span></p>
              <ImageUpload value={m.photoUrl} onChange={(url) => onChange(i, { photoUrl: url })} label="رفع صورة" />
            </div>
          </Card>
        )
      })}
    </section>
  )
}
