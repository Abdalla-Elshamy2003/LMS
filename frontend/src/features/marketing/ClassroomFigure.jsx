import { ILLUSTRATIONS } from '../../lib/illustrations'

/** The illustrative classroom scene, as one large rounded figure. Generated art: never captioned as a real center. */
export default function ClassroomFigure({ className = '' }) {
  return (
    <figure className={`mx-auto max-w-6xl px-5 ${className}`}>
      <img src={ILLUSTRATIONS.classroom} alt="مدرس يشرح على السبورة لطلاب في السنتر" width="1600" height="900"
        loading="lazy" decoding="async" className="aspect-video w-full rounded-3xl border border-ink-200 object-cover shadow-card" />
    </figure>
  )
}
