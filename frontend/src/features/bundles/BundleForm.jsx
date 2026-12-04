import { ExternalLink, Save, Trash2 } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { Card, Field } from '../../components/ui'
import { Ltr, PendingButton } from '../_shared'

/** The package itself: name, page link, copy, price and how head office gets paid, and whether visitors see it. */
export default function BundleForm({ form, set, saving, deleting, onSave, onDelete }) {
  const busy = saving || deleting
  return (
    <Card as="form" mark ink="sun" onSubmit={(e) => { e.preventDefault(); onSave() }} className="space-y-4">
      <h2 className="section-title">{form.id ? 'بيانات الباقة' : 'باقة جديدة'}</h2>
      <Field label="اسم الباقة">
        {(p) => <input {...p} className="input" value={form.name} onChange={set('name')} placeholder="باقة التفوّق" />}
      </Field>
      <Field label="رابط الصفحة (بالإنجليزي)">
        {(p) => (
          <div className="flex items-center gap-2" dir="ltr">
            <span className="text-sm text-ink-600">/packages/</span>
            <input {...p} className="input" value={form.slug} onChange={set('slug')} placeholder="excellence" />
          </div>
        )}
      </Field>
      <Field label="سطر تعريفي">
        {(p) => <input {...p} className="input" value={form.tagline} onChange={set('tagline')} placeholder="٥ مدرسين · ٥ مواد · صفحة واحدة" />}
      </Field>
      <Field label="وصف الباقة">
        {(p) => <textarea {...p} className="input min-h-28" value={form.description} onChange={set('description')} />}
      </Field>

      <div role="group" aria-label="سعر الباقة وطريقة الدفع" className="space-y-3 border-t border-ink-200 pt-4">
        <h3 className="font-display text-base font-bold text-ink-900">سعر الباقة وطريقة الدفع</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="سعر الباقة كلها (ج.م)" hint="من غير سعر الباقة مش بتتباع، بتفضل صفحة عرض بس.">
            {(p) => <input {...p} type="number" min="0" className="input" value={form.price ?? ''} onChange={set('price')} placeholder="مثال: 2999" />}
          </Field>
          <p className="self-center text-sm leading-relaxed text-ink-600">
            {form.coursesValue > 0 && <>قيمة كورسات المدرسين منفصلة: <Ltr className="font-semibold text-ink-900">{fmtNum(Number(form.coursesValue))} ج.م</Ltr></>}
          </p>
          <Field label="رقم إنستاباي للإدارة">
            {(p) => <input {...p} dir="ltr" className="input" value={form.instapayNumber || ''} onChange={set('instapayNumber')} />}
          </Field>
          <Field label="رقم فودافون كاش للإدارة">
            {(p) => <input {...p} dir="ltr" inputMode="tel" className="input" value={form.vodafoneCashNumber || ''} onChange={set('vodafoneCashNumber')} />}
          </Field>
        </div>
        <Field label="ملاحظة الدفع">
          {(p) => <input {...p} className="input" value={form.paymentNote || ''} onChange={set('paymentNote')} placeholder="مثال: ابعت صورة الإيصال على واتساب الإدارة" />}
        </Field>
      </div>

      <div className="flex flex-wrap items-end gap-5 border-t border-ink-200 pt-4">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.published} onChange={set('published')} />ظاهرة للزوار
        </label>
        <Field label="الترتيب" className="w-24">
          {(p) => <input {...p} type="number" className="input" value={form.sortOrder} onChange={set('sortOrder')} />}
        </Field>
      </div>

      <div className="flex flex-wrap gap-2">
        <PendingButton pending={saving} disabled={busy} icon={Save}>حفظ الباقة</PendingButton>
        {form.id && form.published && (
          <a className="btn-ghost" href={`/packages/${form.slug}`} target="_blank" rel="noreferrer">
            <ExternalLink size={16} aria-hidden="true" />عرض الصفحة<span className="sr-only"> (تفتح في تبويب جديد)</span>
          </a>
        )}
        {form.id && (
          <PendingButton type="button" pending={deleting} disabled={busy} icon={Trash2} onClick={onDelete} className="btn-ghost text-rose-700">حذف</PendingButton>
        )}
      </div>
    </Card>
  )
}
