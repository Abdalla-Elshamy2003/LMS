import { useId } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { Avatar, Field, Tag } from '../../components/ui'
import ImageUpload from '../../components/ImageUpload'

const ICON_BUTTON = 'btn-ghost h-11 w-11 !px-0'

/** Whether subscribers get this teacher's courses now. */
function PageTag({ linked, published }) {
  if (!linked) return <Tag tone="warning">من غير صفحة</Tag>
  return published ? <Tag tone="success">صفحته منشورة</Tag> : <Tag tone="warning">صفحته مش منشورة</Tag>
}

export default function BundleMemberRow({ member: m, index, total, academies, taken, errors, open, onToggle, onChange, onMove, onRemove }) {
  const panel = useId()
  const academy = academies.find((a) => a.id === m.academyId)
  const teacherName = academy?.name || m.teacherName
  const name = m.displayName || (m.academyId && teacherName) || `مدرس ${fmtNum(index + 1)}`
  const link = (id) => {
    const a = academies.find((x) => String(x.id) === id)
    onChange({ academyId: a ? a.id : null, teacherName: '', teacherPhotoUrl: '', open: Boolean(a?.published), ...(a && !m.subject ? { subject: a.subject || '' } : {}) })
  }
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:px-4">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={panel} className="group flex min-h-[48px] min-w-[200px] flex-1 items-center gap-3 text-start">
          <Avatar name={name} src={m.photoUrl || academy?.photoUrl || m.teacherPhotoUrl} size={42} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink-900 group-hover:underline">{name}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-600">{m.subject || 'من غير مادة'}<PageTag linked={Boolean(m.academyId)} published={academy ? academy.published : m.open} /></span>
          </span>
          <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-ink-600 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <div className="ms-auto flex gap-1">
          <button type="button" className={ICON_BUTTON} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`قدّم ${name} في الترتيب`}><ArrowUp size={16} aria-hidden="true" /></button>
          <button type="button" className={ICON_BUTTON} disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`أخّر ${name} في الترتيب`}><ArrowDown size={16} aria-hidden="true" /></button>
          <button type="button" className={`${ICON_BUTTON} text-rose-700`} onClick={onRemove} aria-label={`شيل ${name} من الباقة`}><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      </div>
      {open && (
        <div id={panel} className="space-y-4 border-t border-ink-100 bg-ink-50 px-4 py-4 sm:px-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="صفحة المدرس" error={errors.academyId} hint="كورسات الصفحة دي هي اللي بتتفتح للمشترك.">
              {(p) => (
                <select {...p} className="input" value={m.academyId ?? ''} onChange={(e) => link(e.target.value)}>
                  <option value="">من غير صفحة (قريباً)</option>
                  {m.academyId && !academy && <option value={m.academyId}>{m.teacherName || 'الصفحة الحالية'} (مش متاحة)</option>}
                  {academies.map((a) => <option key={a.id} value={a.id} disabled={taken.includes(a.id)}>{a.name} — {a.subject}{taken.includes(a.id) ? ' (في الباقة)' : a.published ? '' : ' (مش منشورة)'}</option>)}
                </select>
              )}
            </Field>
            <Field label="المادة" required error={errors.subject}>
              {(p) => <input {...p} maxLength={100} className="input" value={m.subject} onChange={(e) => onChange({ subject: e.target.value })} placeholder="الفيزياء" />}
            </Field>
            <Field label="الاسم في صفحة الباقة" hint="لو فاضي بياخد اسم صفحة المدرس.">
              {(p) => <input {...p} maxLength={120} className="input" value={m.displayName} onChange={(e) => onChange({ displayName: e.target.value })} placeholder={teacherName || 'مستر ...'} />}
            </Field>
            <Field label="فيديو تعريفي" error={errors.introVideoUrl} hint="اختياري.">
              {(p) => <input {...p} className="input" dir="ltr" value={m.introVideoUrl} onChange={(e) => onChange({ introVideoUrl: e.target.value })} placeholder="https://youtu.be/..." />}
            </Field>
          </div>
          <div>
            <p className="label">صورته في الباقة <span className="font-normal text-ink-600">(لو فاضية بتتاخد صورة صفحته)</span></p>
            <ImageUpload value={m.photoUrl} onChange={(url) => onChange({ photoUrl: url })} label="ارفع صورة" />
          </div>
        </div>
      )}
    </li>
  )
}
