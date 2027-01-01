import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { apiErrorMessage } from '../lib/apiError'
import { Avatar, Card, EmptyState, Resource, Skeleton } from '../components/ui'
import { FilterChips } from '../features/_shared'
import PageHero from '../components/shell/PageHero'

const num = (n) => n.toLocaleString('ar-EG')
const FILTER_BASE = 'inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition'
const FILTER_STATE = { on: 'border-brand-600 bg-brand-600 text-white', off: 'border-ink-200 bg-white text-ink-700 hover:border-brand-300' }

function PackageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-60 w-full rounded-3xl" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 w-full" />)}</div>
    </div>
  )
}

function CourseCard({ course, busy, onOpen }) {
  const { t } = course
  return (
    <Card as="button" type="button" interactive mark ink="brand" padding="" onClick={() => onOpen(course)} disabled={busy} aria-busy={busy}
      className={`block w-full text-start ${busy ? 'opacity-60' : ''}`}>
      <span className="relative block aspect-[16/10] bg-brand-800">
        {course.coverUrl
          ? <img src={course.coverUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          : <span className="absolute inset-0 grid place-items-center text-brand-200"><BookOpen size={40} aria-hidden="true" /></span>}
        {course.year && <span className="absolute start-3 top-3 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-ink-800">{course.year}</span>}
      </span>
      <span className="block p-4 sm:p-5">
        <span className="flex items-center gap-2 text-xs font-semibold text-ink-600">
          <Avatar name={t.name} src={t.photoUrl} size={24} />
          <span className="min-w-0 truncate">{t.name} · {t.subject}</span>
        </span>
        <span className="mt-2 line-clamp-1 block font-display text-base font-bold text-ink-900">{course.title}</span>
        {course.description && <span className="mt-1 line-clamp-2 block text-xs leading-6 text-ink-600">{course.description}</span>}
        <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-brand-700">ابدأ الكورس<ArrowLeft size={14} aria-hidden="true" /></span>
      </span>
    </Card>
  )
}

/**
 * "باقتي": everything a package opened, in one place — every teacher's courses side by side. A course belongs to its
 * teacher's space, so opening one moves the student into that teacher (same account) and straight into the course.
 */
export default function MyPackage() {
  const packages = useResource('/me/packages')
  return (
    <Resource resource={packages} skeleton={<PackageSkeleton />}>
      {(list) => (list?.length ? <Packages list={list} /> : (
        <div className="space-y-6">
          <PageHero />
          <div className="card"><EmptyState topic="courses" title="مفيش باقة مفعّلة على حسابك" hint="اشترك في باقة مدرسين وكل فيديوهاتهم هتتجمع هنا في مكان واحد."
            action={<Link to="/#packages" className="btn-primary">شوف باقات المدرسين</Link>} /></div>
        </div>
      ))}
    </Resource>
  )
}

/** One package fills the page; with more than one, a row of names switches between them. */
function Packages({ list }) {
  const [id, setId] = useState(list[0].id)
  const pkg = list.find((p) => p.id === id) || list[0]
  return (
    <div className="space-y-4">
      {list.length > 1 && <FilterChips label="باقاتي" value={pkg.id} onChange={setId} options={list.map((p) => ({ value: p.id, label: p.name }))} />}
      <PackageView key={pkg.id} pkg={pkg} />
    </div>
  )
}

function PackageView({ pkg }) {
  const { switchTeacher } = useAuth()
  const navigate = useNavigate()
  const [teacher, setTeacher] = useState('all')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')

  const teachers = pkg.teachers || []
  const cards = useMemo(() => teachers.flatMap((t) => t.courses.map((c) => ({ ...c, t }))), [teachers])
  const shown = teacher === 'all' ? cards : cards.filter((c) => c.t.slug === teacher)

  const open = async (c) => {
    if (busy) return
    if (c.t.current) return navigate(`/app/courses/${c.id}`)
    setBusy(c.id); setError('')
    try { await switchTeacher(c.t.seatUserId, `/app/courses/${c.id}`) }
    catch (e) { setError(apiErrorMessage(e, 'تعذّر فتح الكورس')); setBusy(null) }
  }

  return (
    <div className="space-y-6">
      <PageHero title={pkg.name} description={`${num(teachers.length)} مدرسين · ${num(cards.length)} كورس مفتوح لك`}>
        <ul className="flex -space-x-3 space-x-reverse" aria-label="مدرسو الباقة">
          {teachers.map((t) => (
            <li key={t.slug} title={t.subject} className="rounded-full ring-2 ring-white">
              <Avatar name={t.name || t.subject} src={t.photoUrl} size={48} color="bg-brand-600" />
              <span className="sr-only">{t.subject}</span>
            </li>
          ))}
        </ul>
      </PageHero>

      <div role="group" aria-label="تصفية حسب المدرس" className="flex gap-2 overflow-x-auto pb-1">
        <button type="button" onClick={() => setTeacher('all')} aria-pressed={teacher === 'all'}
          className={`${FILTER_BASE} ${FILTER_STATE[teacher === 'all' ? 'on' : 'off']}`}>كل المدرسين</button>
        {teachers.map((t) => (
          <button key={t.slug} type="button" onClick={() => setTeacher(t.slug)} aria-pressed={teacher === t.slug}
            className={`${FILTER_BASE} ps-1.5 ${FILTER_STATE[teacher === t.slug ? 'on' : 'off']}`}>
            <Avatar name={t.name || t.subject} src={t.photoUrl} size={30} color="bg-brand-800" />
            {t.subject}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</div>}

      {shown.length === 0
        ? <div className="card"><EmptyState topic="courses" title="مفيش كورسات هنا لسه" /></div>
        : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((c) => <li key={c.id}><CourseCard course={c} busy={busy === c.id} onOpen={open} /></li>)}
          </ul>
        )}
      <p className="text-center text-xs text-ink-500">كل مدرس ليه حضوره وامتحاناته وواجباته في مساحته — تقدر تتنقل بينهم من «مدرسيني» فوق.</p>
    </div>
  )
}
