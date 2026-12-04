import MarkerStroke from '../../components/board/MarkerStroke'
import Pinned from '../../components/board/Pinned'
import { ILLUSTRATIONS } from '../../lib/illustrations'
import SectionHead from './SectionHead'
import { PROTECTION } from './content'

/** How content and exams are protected: the lesson it protects pinned on one side, the checklist sheet on the other. */
export default function ProtectionSection() {
  return (
    <section className="mt-24 border-y border-ink-200 bg-ink-50 sm:mt-32">
      <div className="mx-auto grid max-w-[82rem] items-center gap-x-16 gap-y-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2 xl:px-10">
        <div>
          <SectionHead title="شرحك ليك.. وامتحانك بجد">
            اتبنت المنصة من الأول على إن المحتوى ما يتسرّبش والامتحان يقيس الطالب فعلاً، من غير ما نعقّد حياة حد.
          </SectionHead>
          <Pinned as="figure" magnet="sun" tilt={1} className="mt-12 !rounded-3xl p-2">
            <img src={ILLUSTRATIONS.classroom} alt="مدرس يشرح على السبورة لطلاب في السنتر" width="1600" height="900" loading="lazy" decoding="async"
              className="aspect-[16/10] h-auto w-full rounded-2xl object-cover" />
          </Pinned>
        </div>
        <Pinned magnet="mint" tilt={-1} className="px-6 pb-7 pt-9 sm:px-9">
          <p className="marker-note text-xl text-ink-500">حماية المحتوى والامتحانات</p>
          <ul className="mt-4 divide-y divide-dashed divide-ink-200">
            {PROTECTION.map((item, i) => (
              <li key={item} className="flex items-center gap-4 py-3.5 font-display text-lg font-bold leading-snug text-ink-900">
                <MarkerStroke shape="tick" ink="mint" width={4.5} delay={150 + i * 110} duration={380} className="h-6 w-6 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </Pinned>
      </div>
    </section>
  )
}
