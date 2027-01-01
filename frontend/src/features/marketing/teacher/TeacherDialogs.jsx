import { Check, Megaphone, PlayCircle } from 'lucide-react'
import { Modal } from '../../../components/ui'
import { embedUrl } from '../../../lib/videoEmbed'

/** A lesson preview: a published video, or one of the short worked examples. */
export function LessonDialog({ lesson, onClose }) {
  const embed = lesson?.url ? embedUrl(lesson.url) : null
  return (
    <Modal open={Boolean(lesson)} onClose={onClose} title={lesson?.title || ''} icon={PlayCircle} size={lesson?.url ? 'lg' : 'wide'}>
      {lesson && (
        <>
          <p className="text-sm font-semibold text-ink-600">{lesson.url ? `درس بالفيديو${lesson.category ? ` · ${lesson.category}` : ''}` : `مثال تعليمي للمعاينة · ${lesson.tag}`}</p>
          {lesson.url ? (
            <div className="relative mt-4 aspect-video overflow-hidden rounded-2xl bg-ink-950">
              {embed
                ? <iframe src={embed} referrerPolicy="strict-origin-when-cross-origin" title={lesson.title} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="absolute inset-0 h-full w-full border-0" />
                : <video src={lesson.url} controls playsInline poster={lesson.poster || undefined} className="absolute inset-0 h-full w-full" />}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl bg-brand-50 px-3 py-8 text-center font-display text-3xl font-bold text-brand-900"><bdi dir="ltr">{lesson.formula}</bdi></p>
          )}
          {(lesson.text || lesson.description) && <p className="mt-4 text-base leading-loose text-ink-700">{lesson.text || lesson.description}</p>}
          {lesson.answer && <p className="mt-3 font-bold text-mint-800">{lesson.answer}</p>}
          <button type="button" className="btn-primary btn-lg mt-6 w-full" onClick={onClose}>{lesson.url ? 'إغلاق' : 'تمام، فهمتها'} <Check size={18} aria-hidden="true" /></button>
        </>
      )}
    </Modal>
  )
}

/** One of the teacher's posters, enlarged. */
export function PosterDialog({ src, name, onClose }) {
  return (
    <Modal open={Boolean(src)} onClose={onClose} title="إعلان المستر" icon={Megaphone}>
      {src && <img src={src} alt={`إعلان مستر ${name}`} className="mx-auto max-h-[72vh] w-auto rounded-2xl object-contain" />}
    </Modal>
  )
}
