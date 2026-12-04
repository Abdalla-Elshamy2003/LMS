import { Play, UploadCloud, Video } from 'lucide-react'
import ProtectedVideo from '../assessment/ProtectedVideo'
import LessonPreview from './LessonPreview'

function EmptyStage({ staff, onAddMaterial }) {
  return (
    <div className="p-7 text-center">
      <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-mint-300"><Video size={30} aria-hidden="true" /></div>
      <h3 className="font-display text-xl font-bold">كل المعرفة تبدأ من هنا</h3>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-brand-100">
        {staff ? 'أضف فيديو الشرح، أو ابدأ بنص الدرس والملفات المرفقة.' : 'تابع شرح الدرس والملفات أسفل المساحة. سيظهر فيديو المدرس هنا عند إضافته.'}
      </p>
      {staff && <button type="button" onClick={onAddMaterial} className="btn-primary mt-5"><UploadCloud size={17} aria-hidden="true" /> رفع فيديو أو ملفات</button>}
    </div>
  )
}

/**
 * The lesson's screen: the pre-watch preview for a student, then the protected player, or an empty slot.
 * `player` carries the props ProtectedVideo needs, untouched, so playback protection stays in one place.
 */
export default function LessonStage({ lesson, course, videos, materials, selected, showPreview, staff, player, onStart, onSelectVideo, onAddMaterial }) {
  return (
    <>
      <div className="overflow-hidden rounded-3xl bg-ink-950 text-white shadow-card">
        <div className="relative flex aspect-video items-center justify-center">
          {showPreview
            ? <LessonPreview lesson={lesson} course={course} videos={videos} materials={materials} onStart={onStart} />
            : selected
              ? <ProtectedVideo key={selected.id} material={selected} {...player} />
              : <EmptyStage staff={staff} onAddMaterial={onAddMaterial} />}
        </div>
        {selected && !showPreview && (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3">
            <span className="min-w-0 truncate text-sm">{selected.title}</span>
            <span className="shrink-0 text-xs text-mint-200">المشاهدة داخل المنصة</span>
          </div>
        )}
      </div>
      {videos.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="فيديوهات الدرس">
          {videos.map((m, i) => (
            <button key={m.id} type="button" aria-pressed={selected?.id === m.id} className={selected?.id === m.id ? 'btn-primary' : 'btn-ghost'} onClick={() => onSelectVideo(m.id)}>
              <Play size={14} aria-hidden="true" /> {i + 1}. {m.title}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
