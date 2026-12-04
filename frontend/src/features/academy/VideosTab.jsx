import { useState } from 'react'
import { PlayCircle, Plus, Trash2 } from 'lucide-react'
import { EmptyState, Field, Section } from '../../components/ui'
import ImageUpload from '../../components/ImageUpload'
import { fmtNum } from '../../lib/format'
import { Ltr, PendingButton } from '../_shared'
import { BLANK_VIDEO } from './academy.config'
import { bindField } from './controls'

const fallbackPoster = (index) => `/images/course-${(index % 6) + 1}.png`

/** Free video lessons shown on the teacher's public page. Adding or removing one publishes straight away. */
export default function VideosTab({ videos, busy, onSaveVideos }) {
  const [video, setVideo] = useState(BLANK_VIDEO)
  const add = (e) => {
    e.preventDefault()
    onSaveVideos([...videos, video], 'تم نشر الدرس على صفحة المستر', () => setVideo(BLANK_VIDEO))
  }
  const remove = (index) => onSaveVideos(videos.filter((_, i) => i !== index), 'تم حذف الدرس')

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
      <Section title="درس فيديو جديد" description="الدرس بيظهر على صفحة المستر فوراً بعد الحفظ، جنب الكورسات في نفس السلايدر.">
        <form onSubmit={add} className="space-y-4">
          <Field label="عنوان الدرس" required>{(p) => <input {...p} {...bindField(video, setVideo, 'title')} maxLength={140} className="input" />}</Field>
          <Field label="الصف / التصنيف">{(p) => <input {...p} {...bindField(video, setVideo, 'category')} maxLength={60} placeholder="الصف الثالث الثانوي" className="input" />}</Field>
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

      <Section title={<>دروس الفيديو <span className="tabular text-sm font-normal text-ink-500">({fmtNum(videos.length)})</span></>}>
        {videos.length === 0 ? (
          <EmptyState icon={PlayCircle} title="لسه مفيش دروس فيديو" hint="ابدأ بإضافة أول درس من النموذج المجاور." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {videos.map((v, i) => (
              <li key={`${v.url}-${i}`} className="flex items-center gap-4 py-3">
                <img src={v.poster || fallbackPoster(i)} alt="" width="64" height="64" loading="lazy" decoding="async" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-900">{v.title}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{v.category || '—'}</p>
                  <p className="truncate text-xs text-ink-500"><Ltr>{v.url}</Ltr></p>
                </div>
                <button type="button" disabled={busy} aria-label={`حذف ${v.title}`} onClick={() => remove(i)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
