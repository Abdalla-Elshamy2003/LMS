import { useParams } from 'react-router-dom'
import { BookOpen, CheckCircle2, Clock, GraduationCap, Users2 } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { SITE, usePageMeta } from '../lib/seo'
import { Avatar, EmptyState, Skeleton } from '../components/ui'
import Pinned from '../components/board/Pinned'
import { Underlined } from '../components/board/MarkerStroke'
import MarketingPage from '../features/marketing/MarketingPage'
import LoadProblem from '../features/marketing/LoadProblem'
import CourseSheet from '../features/marketing/CourseSheet'

const personJsonLd = (t, id) => ({
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: t.name,
  ...(t.title ? { jobTitle: t.title } : {}),
  ...(t.bio ? { description: t.bio } : {}),
  ...(t.photoUrl ? { image: t.photoUrl } : {}),
  ...(t.subjects ? { knowsAbout: t.subjects } : {}),
  url: `${SITE.url}/teachers/${id}`,
})

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-28 sm:pt-36" role="status" aria-label="جارٍ التحميل">
      <div className="flex items-center gap-5"><Skeleton className="h-28 w-28 rounded-3xl" /><div className="flex-1 space-y-3"><Skeleton className="h-9 w-2/3" /><Skeleton className="h-5 w-1/3" /></div></div>
      <Skeleton className="mt-8 h-20 w-full" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2"><Skeleton className="h-56 w-full" /><Skeleton className="h-56 w-full" /></div>
    </div>
  )
}

function Fact({ icon: Icon, children }) {
  return <li className="flex items-center gap-2 text-ink-700"><Icon size={18} className="shrink-0 text-brand-600" aria-hidden="true" />{children}</li>
}

export default function TeacherProfile() {
  const { id } = useParams()
  const { data: teacher, error, status, reload } = useResource(`/public/teachers/${id}`)
  usePageMeta({
    title: teacher ? [teacher.name, teacher.title].filter(Boolean).join(' — ') : undefined,
    description: teacher?.bio || undefined,
    path: `/teachers/${id}`,
    image: teacher?.photoUrl || undefined,
    jsonLd: teacher ? personJsonLd(teacher, id) : undefined,
  })

  if (error && !teacher) {
    return <LoadProblem missing={status === 404} title="صفحة المدرس دي مش متاحة" hint="ممكن تكون اتقفلت أو الرابط قديم." onRetry={reload} />
  }
  if (!teacher) return <MarketingPage><ProfileSkeleton /></MarketingPage>

  const courses = teacher.courses || []
  return (
    <MarketingPage>
      <section className="mx-auto max-w-5xl px-5 pb-12 pt-28 sm:pt-36">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
          <Pinned magnet="sun" tilt={-2} className="w-fit shrink-0 p-2">
            {teacher.photoUrl
              ? <img src={teacher.photoUrl} alt={teacher.name} width="144" height="144" className="h-32 w-32 rounded-xl object-cover sm:h-36 sm:w-36" />
              : <Avatar name={teacher.name} size={128} className="!rounded-xl" />}
          </Pinned>
          <div className="min-w-0">
            <h1 className="text-4xl font-extrabold leading-tight text-ink-900 sm:text-5xl"><Underlined>{teacher.name}</Underlined></h1>
            {teacher.title && <p className="mt-3 text-lg font-semibold text-brand-700">{teacher.title}</p>}
          </div>
        </div>

        {teacher.bio && <p className="mt-8 max-w-[68ch] text-[17px] leading-loose text-ink-700">{teacher.bio}</p>}

        <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          <Fact icon={BookOpen}><b className="tabular font-bold text-ink-900">{Number(teacher.courseCount ?? 0).toLocaleString('ar-EG')}</b> كورس</Fact>
          <Fact icon={Users2}><b className="tabular font-bold text-ink-900">{Number(teacher.studentCount ?? 0).toLocaleString('ar-EG')}</b> طالب</Fact>
          {teacher.subjects && <Fact icon={GraduationCap}>{teacher.subjects}</Fact>}
          {teacher.schedule && <Fact icon={Clock}>{teacher.schedule}</Fact>}
        </ul>
      </section>

      <section className="border-t border-ink-200 bg-ink-50/70 px-5 pb-24 pt-14">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-3xl font-extrabold text-ink-900">كورسات {teacher.name}</h2>
          {courses.length === 0 ? (
            <div className="ghost-cell mt-8"><EmptyState icon={BookOpen} title="لا توجد كورسات متاحة حالياً" /></div>
          ) : (
            <div className="mt-10 grid gap-x-6 gap-y-9 sm:grid-cols-2">
              {courses.map((course, i) => <CourseSheet key={course.id} course={course} index={i} />)}
            </div>
          )}
          <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-ink-600">
            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" aria-hidden="true" /> حوّل المبلغ للمستر، وخد منه كود الاشتراك، والكورس يتفتح على طول
          </p>
        </div>
      </section>
    </MarketingPage>
  )
}
