import { BookOpen, GraduationCap, Layers, Users } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { ProgressBar, Resource, Skeleton, StatTile } from '../../components/ui'
import { fmtDate, fmtNum } from '../../lib/format'
import { DataTable } from '../_shared'
import QuickLinks from './QuickLinks'

const EMPTY = { kpis: {}, perTeacher: [], recentStudents: [] }
const withDefaults = (d) => ({ ...EMPTY, ...d })

const tiles = (k) => [
  { tab: 'teachers', icon: GraduationCap, tone: 'brand', label: 'المدرسين', value: k.teachers, hint: `${fmtNum(k.publishedTeachers)} منشور` },
  { tab: 'students', icon: Users, tone: 'mint', label: 'الطلاب', value: k.students, hint: 'كل طالب محسوب مرة واحدة' },
  { tab: 'courses', icon: BookOpen, tone: 'grape', label: 'الكورسات المتاحة', value: k.courses, hint: 'عند كل المدرسين' },
  { tab: 'packages', icon: Layers, tone: 'sun', label: 'الباقات', value: k.packages, hint: `${fmtNum(k.packageSubscribers)} مشترك في باقة` },
]

const teacherColumns = (max) => [
  {
    key: 'name', header: 'المدرس', primary: true, sortable: true,
    cell: (t) => <><p className="font-semibold text-ink-900">{t.name}</p>{t.subject && <p className="text-xs text-ink-500">{t.subject}</p>}</>,
  },
  {
    key: 'students', header: 'الطلاب', sortable: true,
    cell: (t) => (
      <div className="min-w-[7rem]">
        <span className="tabular font-semibold text-ink-900">{fmtNum(t.students)}</span>
        <ProgressBar className="mt-1.5" value={Math.max(4, (t.students / max) * 100)} label={`طلاب ${t.name}`} />
      </div>
    ),
  },
  { key: 'courses', header: 'الكورسات', align: 'end', sortable: true, cell: (t) => <span className="tabular">{fmtNum(t.courses)}</span> },
]

const RECENT_COLUMNS = [
  { key: 'name', header: 'الطالب', primary: true, cell: (s) => <span className="font-semibold text-ink-900">{s.name}</span> },
  { key: 'teacher', header: 'المدرس' },
  { key: 'at', header: 'التسجيل', sortValue: (s) => s.at, sortable: true, cell: (s) => <span className="tabular text-ink-600">{fmtDate(s.at)}</span> },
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
        const max = Math.max(1, ...data.perTeacher.map((t) => t.students || 0))
        return (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {tiles(data.kpis).map(({ tab, value, ...tile }) => (
                <StatTile key={tab} {...tile} value={Number(value || 0)} format={fmtNum} to={`?tab=${tab}`} />
              ))}
            </div>
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <section className="min-w-0 space-y-3">
                <h2 className="section-title">الطلاب عند كل مدرس</h2>
                <DataTable caption="الطلاب عند كل مدرس" columns={teacherColumns(max)} rows={data.perTeacher} rowKey={(t) => t.name}
                  topic="students" maxHeight={null} minWidth="min-w-[480px]" dense
                  empty={{ title: 'لسه مفيش مدرسين' }} />
              </section>
              <section className="min-w-0 space-y-3">
                <h2 className="section-title">آخر الطلاب المسجّلين</h2>
                <DataTable caption="آخر الطلاب المسجّلين" columns={RECENT_COLUMNS} rows={data.recentStudents.map((s, i) => ({ ...s, row: i }))} rowKey={(s) => s.row}
                  topic="students" maxHeight={null} minWidth="min-w-[420px]" dense
                  empty={{ title: 'لسه مفيش طلاب' }} />
              </section>
            </div>
            <QuickLinks />
          </div>
        )
      }}
    </Resource>
  )
}
