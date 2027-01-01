import { Card, Field } from '../../components/ui'
import { Money } from '../_shared'

/** A titled group of the form; the page is long enough that each needs its own heading. */
function Group({ title, hint, ink, children }) {
  return (
    <Card as="section" mark ink={ink} className="space-y-4">
      <div><h2 className="section-title">{title}</h2>{hint && <p className="mt-1 text-sm text-ink-600">{hint}</p>}</div>
      {children}
    </Card>
  )
}

/** What the price means next to buying each teacher's courses apart. */
function PriceCompare({ price, worth }) {
  if (!(worth > 0)) return null
  const saving = Number(price) > 0 ? worth - Number(price) : 0
  return (
    <p className="text-sm leading-relaxed text-ink-700">
      كورسات المدرسين لو اتشترت لوحدها بـ <Money value={worth} className="font-semibold text-ink-900" />.
      {saving > 0 && <> الطالب بيوفّر <Money value={saving} className="font-semibold text-emerald-800" />.</>}
      {saving < 0 && <span className="block font-semibold text-amber-800">سعر الباقة أغلى من شراء الكورسات لوحدها.</span>}
    </p>
  )
}

/** The package itself: name, page link, copy, price and how head office gets paid, and whether visitors see it. */
export default function BundleForm({ form, saved, errors, onEdit, onSubmit }) {
  const set = (k) => (e) => { const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value; onEdit((f) => ({ ...f, [k]: value })) }
  const moved = saved && form.slug.trim() !== saved.slug
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit() }} className="grid items-start gap-5 xl:grid-cols-2">
      {/* Enter in any field saves; the button people see is in the bar at the bottom. */}
      <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
      <Group title="اللي الطالب بيشوفه" ink="sun">
        <Field label="اسم الباقة" required error={errors.name}>
          {(p) => <input {...p} maxLength={150} className="input" value={form.name} onChange={set('name')} placeholder="باقة التفوّق" />}
        </Field>
        <Field label="رابط الصفحة (بالإنجليزي)" required error={errors.slug}
          hint={moved ? 'خلي بالك: الرابط القديم هيقف، وأي حد معاه الرابط ده مش هيوصل.' : 'حروف إنجليزية وأرقام وشرطة.'}>
          {(p) => (
            <div className="flex items-center gap-2" dir="ltr">
              <span className="text-sm text-ink-600">/packages/</span>
              <input {...p} maxLength={70} className="input" autoCapitalize="none" spellCheck="false" value={form.slug}
                onChange={(e) => { const value = e.target.value.toLowerCase().replace(/[\s_]+/g, '-'); onEdit((f) => ({ ...f, slug: value })) }} placeholder="excellence" />
            </div>
          )}
        </Field>
        <Field label="سطر تعريفي">
          {(p) => <input {...p} maxLength={220} className="input" value={form.tagline} onChange={set('tagline')} placeholder="٥ مدرسين · ٥ مواد · صفحة واحدة" />}
        </Field>
        <Field label="وصف الباقة">
          {(p) => <textarea {...p} maxLength={1500} className="input min-h-28" value={form.description} onChange={set('description')} />}
        </Field>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4 border-t border-ink-200 pt-4">
          <label className="flex min-h-[44px] flex-1 basis-60 cursor-pointer items-start gap-3">
            <input type="checkbox" data-field="published" className="mt-0.5 h-5 w-5 accent-brand-600" checked={form.published} onChange={set('published')} />
            <span className="text-sm"><b className="font-semibold text-ink-900">ظاهرة للزوار</b><span className="block text-ink-600">لو مخفية، صفحتها وصفحة الاشتراك بيتقفلوا. المشتركين الحاليين بيفضلوا زي ما هم.</span></span>
          </label>
          <Field label="ترتيب الظهور" className="w-28">
            {(p) => <input {...p} type="number" inputMode="numeric" className="input" value={form.sortOrder} onChange={set('sortOrder')} />}
          </Field>
        </div>
      </Group>

      <Group title="السعر والدفع" ink="mint" hint="الطالب بيحوّل السعر على رقم الإدارة، وإنت بتبعتله كود يفتح الباقة.">
        <Field label="سعر الباقة كلها (ج.م)" hint="من غير سعر الباقة مش بتتباع، بتفضل صفحة عرض بس." error={errors.price}>
          {(p) => <input {...p} data-field="price" type="number" min="1" inputMode="decimal" className="input" value={form.price ?? ''} onChange={set('price')} placeholder="مثال: 2999" />}
        </Field>
        <PriceCompare price={form.price} worth={Number(saved?.coursesValue || 0)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="إنستاباي الإدارة">
            {(p) => <input {...p} data-field="instapayNumber" maxLength={40} dir="ltr" className="input" value={form.instapayNumber || ''} onChange={set('instapayNumber')} />}
          </Field>
          <Field label="فودافون كاش الإدارة">
            {(p) => <input {...p} maxLength={40} dir="ltr" inputMode="tel" className="input" value={form.vodafoneCashNumber || ''} onChange={set('vodafoneCashNumber')} />}
          </Field>
        </div>
        <Field label="ملاحظة الدفع" hint="بتظهر للطالب جنب أرقام التحويل.">
          {(p) => <input {...p} maxLength={500} className="input" value={form.paymentNote || ''} onChange={set('paymentNote')} placeholder="مثال: ابعت صورة الإيصال على واتساب الإدارة" />}
        </Field>
      </Group>
    </form>
  )
}
