import { BookOpen, GraduationCap, Layers, Users } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { ProgressBar, Resource, Section, Skeleton, StatTile } from '../../components/ui'
import { fmtDate, fmtNum } from '../../lib/format'
import QuickLinks from './QuickLinks'

const EMPTY = { kpis: {}, perTeacher: [], recentStudents: [] }
const withDefaults = (d) => ({ ...EMPTY, ...d })

const tiles = (k) => [
  { tab: 'teachers', icon: GraduationCap, tone: 'brand', label: 'المدرسين', value: k.teachers, hint: `${fmtNum(k.publishedTeachers)} منشور` },
  { tab: 'students', icon: Users, tone: 'mint', label: 'الطلاب', value: k.students, hint: 'كل طالب محسوب مرة واحدة' },
  { tab: 'courses', icon: BookOpen, tone: 'grape', label: 'الكورسات المتاحة', value: k.courses, hint: 'عند كل المدرسين' },
  { tab: 'packages', icon: Layers, tone: 'sun', label: 'الباقات', value: k.packages, hint: `${fmtNum(k.packageSubscribers)} مشترك في باقة` },
]

function OverviewSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" /></div>
    </div>
  )
}

export default function OverviewTab() {
  const overview = useResource('/admin/overview', { select: withDefaults })
  return (
    <Resource resource={overview} skeleton={<OverviewSkeleton />}>
      {(data) => {
        const max = Math.max(1, ...data.perTeacher.map((t) => t.students))
        return (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {tiles(data.kpis).map(({ tab, value, ...tile }) => (
                <StatTile key={tab} {...tile} value={Number(value || 0)} format={fmtNum} to={`?tab=${tab}`} />
              ))}
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="الطلاب عند كل مدرس">
                {data.perTeacher.length === 0 ? <p className="text-sm text-ink-500">لسه مفيش مدرسين.</p> : (
                  <ul className="space-y-4">
                    {data.perTeacher.map((t) => (
                      <li key={t.name}>
                        <div className="flex flex-wrap justify-between gap-x-3 text-xs font-semibold text-ink-700">
                          <span>{t.name} <span className="font-normal text-ink-500">· {t.subject}</span></span>
                          <span className="tabular">{fmtNum(t.students)} طالب · {fmtNum(t.courses)} كورس</span>
                        </div>
                        <ProgressBar className="mt-1.5" value={Math.max(4, (t.students / max) * 100)} label={`طلاب ${t.name}`} />
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
              <Section title="آخر الطلاب المسجّلين">
                {data.recentStudents.length === 0 ? <p className="text-sm text-ink-500">لسه مفيش طلاب.</p> : (
                  <ul className="divide-y divide-ink-100">
                    {data.recentStudents.map((s, i) => (
                      <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 text-sm first:pt-0 last:pb-0">
                        <span className="font-semibold text-ink-800">{s.name}</span>
                        <span className="text-xs text-ink-500">{s.teacher} · {fmtDate(s.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </div>
            <QuickLinks />
          </div>
        )
      }}
    </Resource>
  )
}
