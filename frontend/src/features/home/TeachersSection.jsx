import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Search, SearchX } from 'lucide-react'
import { Underlined } from '../../components/board/MarkerStroke'
import { GhostCell } from '../../components/board/Pinned'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import SectionHead from './SectionHead'
import TeacherSheet from './TeacherSheet'

const ROW = 3
/** Two rows on a wide screen to start with (three sheets on a phone, where each fills the screen), then more on request. */
const firstCount = () => (window.matchMedia('(max-width: 639px)').matches ? 3 : 6)
const MORE = 12
const matches = (teacher, query, subject) =>
  (!subject || teacher.subject === subject) &&
  (!query || [teacher.name, teacher.tagline, teacher.subject, teacher.headline].join(' ').includes(query))

const COLS = { sm: 2, lg: 3 }
/** The one free place takes whatever the last row leaves open, so the grid never ends on blank space. */
const FREE_SPAN = { sm: { 1: 'sm:col-span-1', 2: 'sm:col-span-2' }, lg: { 1: 'lg:col-span-1', 2: 'lg:col-span-2' } }
const leftOver = (taken, cols) => (cols - (taken % cols)) % cols

/** A free place on the board, offered to the next teacher. */
function FreeSlot() {
  return (
    <GhostCell className="h-full min-h-[11rem] content-center gap-3 sm:min-h-[16rem]">
      <p className="marker-note -rotate-2 text-2xl text-ink-500">مكان مستر جديد</p>
      <Link to="/contact" className="btn-soft btn-sm">عايز مساحة كمستر</Link>
    </GhostCell>
  )
}

function SheetSkeletons() {
  return (
    <div role="status" aria-label="جارٍ تحميل المدرسين" className="mt-12 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: ROW }, (_, i) => <Skeleton key={i} className="h-[26rem] w-full" />)}
    </div>
  )
}

/** The live teacher list from GET /public/home, searchable by name or subject. */
export default function TeachersSection({ teachers, loading, error, onRetry }) {
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('')
  const searchId = useId()
  const subjectId = useId()

  const subjects = useMemo(() => [...new Set(teachers.map((t) => t.subject).filter(Boolean))], [teachers])
  const query = q.trim()
  const shown = useMemo(() => teachers.filter((t) => matches(t, query, subject)), [teachers, query, subject])
  const filtering = Boolean(query || subject)
  const [first] = useState(firstCount)
  const [limit, setLimit] = useState(first)
  useEffect(() => { setLimit(first) }, [query, subject, first])
  const visible = shown.slice(0, limit)
  const hidden = shown.length - visible.length
  // A lone teacher gets a wide sheet (two of the three columns); the free place sits beside it.
  const solo = shown.length === 1 && !filtering
  const freeLg = filtering || hidden > 0 ? 0 : leftOver(solo ? COLS.lg - 1 : shown.length, COLS.lg)
  const freeSm = leftOver(shown.length, COLS.sm) || COLS.sm
  const clear = () => { setQ(''); setSubject('') }

  return (
    <section id="teachers" className="mx-auto max-w-[82rem] scroll-mt-24 px-5 pt-20 sm:px-8 sm:pt-28 xl:px-10">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-7">
        <SectionHead title={<>اختار المستر.. <Underlined ink="mint">وافتح عالمه</Underlined></>}>
          كل كارت هيوديك لصفحة المستر نفسها: كورساته، طريقته، وزرار الاشتراك.
        </SectionHead>
        <div className="flex w-full flex-wrap gap-3 lg:w-auto">
          <div className="relative min-w-[15rem] flex-1 lg:w-80 lg:flex-none">
            <label htmlFor={searchId} className="sr-only">ابحث باسم المستر أو المادة</label>
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-ink-400" />
            <input id={searchId} type="search" className="input min-h-[48px] ps-11 text-base" placeholder="ابحث باسم المستر أو المادة" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {subjects.length > 1 && (
            <div className="w-full sm:w-48">
              <label htmlFor={subjectId} className="sr-only">المادة</label>
              <select id={subjectId} className="input min-h-[48px] text-base" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">كل المواد</option>
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {loading ? <SheetSkeletons />
        : error ? <div className="mt-10"><ErrorState message={error} onRetry={onRetry} /></div>
        : shown.length === 0 && filtering ? (
          <div className="mt-6" aria-live="polite">
            <EmptyState icon={SearchX} title="مفيش مستر مطابق للبحث" hint="جرّب اسم تاني أو مادة تانية."
              action={<button type="button" onClick={clear} className="btn-soft">امسح البحث</button>} />
          </div>
        ) : (
          <>
            <ul className="mt-12 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((t, i) => <li key={t.slug} className={solo ? 'lg:col-span-2' : undefined}><TeacherSheet teacher={t} index={i} wide={solo} /></li>)}
              {freeLg > 0 && <li className={`${FREE_SPAN.sm[freeSm]} ${FREE_SPAN.lg[freeLg]}`}><FreeSlot /></li>}
            </ul>
            {shown.length > first && (
              <div className="mt-10 flex flex-col items-center gap-3 text-center">
                <p className="tabular text-sm text-ink-600" aria-live="polite">ظاهر {fmtNum(visible.length)} من {fmtNum(shown.length)} مدرس</p>
                {hidden > 0 && (
                  <button type="button" onClick={() => setLimit((n) => n + MORE)} className="btn-outline btn-lg">
                    اعرض مدرسين كمان <ChevronDown size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </>
        )}
    </section>
  )
}
