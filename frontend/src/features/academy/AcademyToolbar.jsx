import { Link } from 'react-router-dom'
import { ExternalLink, Plus } from 'lucide-react'
import { Field } from '../../components/ui'

/** Which teacher space is being edited, who runs it, and the way to its public page. */
export default function AcademyToolbar({ items, selected, onSelect, form, teachers, admin, busy, creating, onToggleCreate, onSetOwner }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label="مساحة المدرس" className="min-w-[220px]">
        {(p) => (
          <select {...p} className="input" disabled={busy} value={selected} onChange={(e) => onSelect(e.target.value)}>
            {items.map((a) => <option key={a.id} value={a.id}>{a.name}{a.defaultHome ? ' · الصفحة الرئيسية' : ''}</option>)}
          </select>
        )}
      </Field>
      {admin && form && (
        <Field label="يديرها المدرس" className="min-w-[220px]">
          {(p) => (
            <select {...p} className="input" disabled={busy} value={form.ownerUserId || ''} onChange={(e) => onSetOwner(e.target.value)}>
              <option value="">غير مربوطة</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
          )}
        </Field>
      )}
      <div className="ms-auto flex flex-wrap gap-2">
        {admin && (
          <button type="button" className="btn-soft" aria-expanded={creating} onClick={onToggleCreate}>
            <Plus size={17} aria-hidden="true" />مساحة مدرس جديدة
          </button>
        )}
        {form && (
          <Link target="_blank" rel="noreferrer" to={`/t/${form.slug}`} className="btn-ghost">
            معاينة الصفحة<ExternalLink size={15} aria-hidden="true" /><span className="sr-only">(تفتح في تبويب جديد)</span>
          </Link>
        )}
      </div>
    </div>
  )
}
