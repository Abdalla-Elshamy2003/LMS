import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpLeft, ChevronDown, Clock, PlayCircle } from 'lucide-react'
import { TeacherPhoto } from '../../../components/bundles/BundleCard'
import { tintStyle } from '../../../components/bundles/bundleArt'
import LessonCard from './LessonCard'
import { FIRST_ITEMS, MAX_ITEMS, count, memberItems, memberName, memberVideos } from './bundleModel'

/** On a phone the lessons sit in one swipeable row, so a package of several teachers stays short. */
const SWIPE_ROW = 'max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-3 max-sm:[&>*]:shrink-0 max-sm:[&>*]:basis-[82%] max-sm:[&>*]:snap-start'

/** One teacher of the package: who they are, the way into their own space, and their lessons with previews. */
export default function MemberSection({ member: m, index: i, onPlay, sectionRef }) {
  const t = m.teacher
  const href = t ? `/t/${t.slug}` : null
  const videos = memberVideos(m)
  const courses = t?.courses || []
  const items = memberItems(m)
  const [limit, setLimit] = useState(FIRST_ITEMS)
  const flip = i % 2 === 1
  const facts = [videos.length > 0 && `${count(videos.length)} فيديو`, courses.length > 0 && `${count(courses.length)} كورس`].filter(Boolean)

  return (
    <section ref={sectionRef} data-index={i} id={`teacher-${i + 1}`} style={tintStyle(i)}
      className={`scroll-mt-32 border-b border-ink-200 px-5 py-12 sm:py-20 ${flip ? 'bg-ink-50/70' : ''}`}>
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-12 lg:gap-16">
        <div className={`mx-auto w-full max-w-[17rem] lg:col-span-4 ${flip ? 'lg:order-2' : ''}`} style={{ rotate: flip ? '1.5deg' : '-1.5deg' }}>
          <TeacherPhoto member={m} alt={memberName(m)} />
        </div>
        <div className="text-center lg:col-span-8 lg:text-start">
          <h2 className="text-3xl font-extrabold leading-tight text-ink-900 sm:text-5xl">{m.name || m.subject}</h2>
          {m.name && <p className="bx-accent-text mt-2 font-display text-xl font-bold">مادة {m.subject}</p>}
          {t?.headline && <p className="mt-4 text-lg font-semibold leading-relaxed text-ink-900">{t.headline}</p>}
          {t?.description && <p className="mt-3 max-w-[62ch] leading-loose text-ink-700 max-lg:mx-auto">{t.description}</p>}
          {facts.length > 0 && <p className="mt-5 text-sm font-semibold text-ink-600">{facts.join(' · ')}</p>}
          <div className="mt-6">
            {href
              ? <Link to={href} className="bx-accent-bg btn btn-lg text-white hover:brightness-110">ادخل مساحة المدرس وكل كورساته <ArrowUpLeft size={17} aria-hidden="true" /></Link>
              : <span className="ghost-cell inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold"><Clock size={16} aria-hidden="true" /> صفحة المدرس قريباً</span>}
          </div>
        </div>
      </div>

      {/* Without a page or videos the note above already says it is coming. */}
      {(href || items.length > 0) && (
        <div className="mx-auto mt-14 max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="text-2xl font-bold text-ink-900">فيديوهات وكورسات {m.name || `مادة ${m.subject}`}</h3>
            {href && items.length > 0 && <p className="text-sm text-ink-600">زر التشغيل للمعاينة · الكارت يدخّلك مساحة المدرس وكل كورساته</p>}
          </div>
          <div className={`mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${items.length > 1 ? SWIPE_ROW : ''}`}>
            {items.length > 0
              ? items.slice(0, limit).map((item) => <LessonCard key={item.key} item={item} subject={m.subject} href={href} onPlay={() => item.preview && onPlay(item.preview)} />)
              : (
                <div className="ghost-cell col-span-full grid place-items-center p-10 text-center">
                  <PlayCircle className="text-ink-400" size={34} aria-hidden="true" />
                  <p className="mt-3 font-display text-lg font-bold text-ink-900">الفيديوهات هتنزل قريباً</p>
                  <p className="mt-1 text-sm">أول ما المدرس يرفع فيديوهاته هتظهر هنا.</p>
                </div>
              )}
            {limit === MAX_ITEMS && href && items.length > MAX_ITEMS && (
              <Link to={href} className="ghost-cell grid min-h-[12rem] place-items-center p-6 text-center transition hover:border-brand-400 hover:bg-brand-50">
                <span><span className="bx-accent-text font-display text-4xl font-extrabold">+{count(items.length - MAX_ITEMS)}</span><span className="mt-2 block text-sm font-semibold text-ink-700">كمان في مساحة المدرس</span></span>
              </Link>
            )}
          </div>
          {limit < Math.min(items.length, MAX_ITEMS) && (
            <div className="mt-6 text-center">
              <button type="button" onClick={() => setLimit(MAX_ITEMS)} aria-label={`اعرض دروس أكتر لـ${memberName(m)}`} className="btn-outline">
                اعرض أكتر <ChevronDown size={17} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
