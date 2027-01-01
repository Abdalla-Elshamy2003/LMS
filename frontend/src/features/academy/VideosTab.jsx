import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Field, Section } from '../../components/ui'
import ImageUpload from '../../components/ImageUpload'
import { fmtNum } from '../../lib/format'
import { DataTable, Ltr, PendingButton, useConfirm } from '../_shared'
import { BLANK_VIDEO } from './academy.config'
import { bindField } from './controls'

const fallbackPoster = (index) => `/images/course-${(index % 6) + 1}.jpg`

const VIDEO_COLUMNS = [
  {
    key: 'title', header: 'الدرس', primary: true,
    cell: (v) => (
      <div className="flex items-center gap-3">
        <img src={v.poster || fallbackPoster(v.index)} alt="" width="56" height="56" loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
        <span className="min-w-0 font-semibold text-ink-900">{v.title}</span>
      </div>
    ),
  },
  { key: 'category', header: 'التصنيف', cell: (v) => v.category || '—' },
  { key: 'url', header: 'الرابط', className: 'max-w-[16rem] truncate text-xs', cell: (v) => <Ltr>{v.url}</Ltr> },
]

/** Free video lessons shown on the teacher's public page. Adding or removing one publishes straight away. */
export default function VideosTab({ videos, busy, onSaveVideos }) {
  const [video, setVideo] = useState(BLANK_VIDEO)
  const [ask, dialog] = useConfirm()
  const add = (e) => {
    e.preventDefault()
    onSaveVideos([...videos, video], 'تم نشر الدرس على صفحة المستر', () => setVideo(BLANK_VIDEO))
  }
  const remove = (v) => ask({ title: `تحذف «${v.title}»؟`, text: 'الدرس هيختفي من صفحة المستر على طول.', label: 'احذف الدرس',
    onConfirm: () => onSaveVideos(videos.filter((_, i) => i !== v.index), 'تم حذف الدرس') })

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
      {dialog}
      <Section title="درس فيديو جديد" description="الدرس بيظهر على صفحة المستر فوراً بعد الحفظ، جنب الكورسات في نفس السلايدر.">
        <form onSubmit={add} className="space-y-4">
          <Field label="عنوان الدرس" required>{(p) => <input {...p} {...bindField(video, setVideo, 'title')} maxLength={140} className="input" />}</Field>
          <Field label="الصف / التصنيف" required>{(p) => <input {...p} {...bindField(video, setVideo, 'category')} maxLength={60} placeholder="الصف الثالث الثانوي" className="input" />}</Field>
          <Field label="رابط الفيديو" required>
            {(p) => <input {...p} {...bindField(video, setVideo, 'url')} type="url" dir="ltr" placeholder="https://youtu.be/..." className="input text-start" />}
          </Field>
          <Field label="وصف مختصر">{(p) => <textarea {...p} {...bindField(video, setVideo, 'description')} rows={3} maxLength={400} className="input resize-y" />}</Field>
          <div>
            <span className="label">صورة الغلاف (اختياري)</span>
            <ImageUpload value={video.poster} label="رفع صورة الغلاف" onChange={(url) => setVideo((f) => ({ ...f, poster: url }))} />
          </div>
          <PendingButton pending={busy} icon={Plus} className="btn-primary w-full">إضافة الدرس</PendingButton>
        </form>
      </Section>

      <section className="min-w-0 space-y-3">
        <h2 className="section-title">دروس الفيديو <span className="tabular text-sm font-normal text-ink-500">({fmtNum(videos.length)})</span></h2>
        <DataTable caption="دروس الفيديو" columns={VIDEO_COLUMNS} rows={videos.map((v, i) => ({ ...v, index: i }))} rowKey={(v) => v.index}
          topic="courses" minWidth="min-w-[460px]" actionsLabel={(v) => `خيارات ${v.title}`}
          empty={{ title: 'لسه مفيش دروس فيديو', hint: 'ابدأ بإضافة أول درس من النموذج المجاور.' }}
          rowActions={(v) => [{ label: 'حذف الدرس', icon: Trash2, danger: true, disabled: busy, onClick: () => remove(v) }]} />
      </section>
    </div>
  )
}
