import { Trash2 } from 'lucide-react'
import { Section, Tag } from '../../components/ui'
import { MAX_POSTERS } from './academy.config'
import { useConfirm } from '../_shared'
import { UploadButton } from './controls'

/** The page's pictures: the teacher's photo, the "about" picture and the promotional posters. Each saves on upload. */
export default function ContentImages({ form, busy, onUpload, onAddPoster, onSaveGallery }) {
  const gallery = form.gallery || []
  const [ask, dialog] = useConfirm()
  const makeFirst = (src) => onSaveGallery([src, ...gallery.filter((x) => x !== src)], 'تم تعيين الصورة الرئيسية')
  return (
    <aside className="space-y-4" aria-label="صور الصفحة">
      {dialog}
      <Section title="صورة المستر">
        <img src={form.photoUrl} alt={`صورة ${form.name}`} width="320" height="320" decoding="async"
          className="aspect-square w-full rounded-2xl border border-ink-200 object-cover" />
        <div className="mt-4"><UploadButton label="رفع صورة المستر" disabled={busy} onPick={(file) => onUpload('photo', file)} /></div>
        <p className="field-hint">PNG أو JPG · حتى 3 ميجابايت. تظهر في مقدمة الصفحة.</p>
      </Section>

      <Section title="صورة قسم «عن المستر»" description="أضف صورة ثانية للشرح أو للمستر. تستخدم الصورة الرئيسية إذا لم ترفع صورة إضافية.">
        <UploadButton label="رفع صورة إضافية" disabled={busy} onPick={(file) => onUpload('cover', file)} />
      </Section>

      <Section title="الصور الدعائية" description="بوسترات المستر. الأولى تظهر في مقدمة الصفحة، وكلها تظهر في قسم «إعلانات المستر».">
        {gallery.length > 0 && (
          <ul className="mb-3 grid grid-cols-2 gap-3">
            {gallery.map((src, i) => (
              <li key={src}>
                <div className="relative overflow-hidden rounded-xl border border-ink-200">
                  <img src={src} alt={`صورة دعائية ${i + 1}`} width="160" height="200" loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover" />
                  {i === 0 && <Tag tone="brand" className="absolute start-1.5 top-1.5 bg-white">الرئيسية</Tag>}
                </div>
                <div className="mt-1 flex items-center justify-between gap-1">
                  {i > 0
                    ? <button type="button" disabled={busy} className="min-h-[44px] rounded-lg px-1 text-xs font-semibold text-brand-700 hover:underline disabled:opacity-50" onClick={() => makeFirst(src)}>اجعلها الأولى</button>
                    : <span />}
                  <button type="button" disabled={busy} aria-label={`حذف الصورة ${i + 1}`}
                    className="grid h-11 w-11 place-items-center rounded-full text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    onClick={() => ask({ title: 'تحذف الصورة؟', text: 'هتختفي من صفحة المستر على طول.', label: 'احذفها', onConfirm: () => onSaveGallery(gallery.filter((x) => x !== src), 'تم حذف الصورة') })}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {gallery.length < MAX_POSTERS && <UploadButton label="رفع صورة دعائية" disabled={busy} onPick={onAddPoster} />}
      </Section>

      <p className="px-1 text-xs leading-relaxed text-ink-500">
        الصور تُحفظ فور رفعها. باقي النصوص والإعدادات تُنشر عند الضغط على حفظ التغييرات.
      </p>
    </aside>
  )
}
