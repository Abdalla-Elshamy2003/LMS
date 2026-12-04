import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, Users } from 'lucide-react'
import { EmptyState, Section, StatTile } from '../../components/ui'
import LearningHub from '../../components/LearningHub'
import DeskSummary from '../assistant/DeskSummary'
import PendingRequests from '../student-catalog/PendingRequests'
import DashboardBanner from './DashboardBanner'
import TodayBoard from './TodayBoard'
import { useToday } from './useToday'
import { hubCopy } from '../learning/hub/hub.config'

export default function TeacherDashboard({ user, data }) {
  const today = useToday()
  const courses = data.myCourses || []
  return (
    <div className="space-y-6">
      <DashboardBanner user={user} description={hubCopy('TEACHER').title} />
      <TodayBoard today={today} />
      <PendingRequests />
      <DeskSummary />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={BookOpen} tone="brand" label="كورساتي" value={data.courses} to="/app/courses" />
        <StatTile icon={Users} tone="mint" label="طلابي" value={data.students} to="/app/students" />
      </div>

      <Section title="كورساتي">
        {courses.length === 0 ? (
          <EmptyState icon={BookOpen} title="لا توجد كورسات بعد" hint="أضف أول كورس من صفحة الكورسات ليظهر هنا مع عدد طلابه."
            action={<Link to="/app/courses" className="btn-soft">الكورسات <ArrowLeft size={15} aria-hidden="true" /></Link>} />
        ) : (
          <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <li key={c.id} className="border-b border-ink-100">
                <Link to={`/app/courses/${c.id}`} className="group flex min-h-[56px] items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink-900 group-hover:text-brand-700">{c.title}</span>
                    <span className="tabular block text-sm text-ink-500">{c.students} طالب</span>
                  </span>
                  <ArrowLeft size={16} className="shrink-0 text-ink-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <LearningHub compact />
    </div>
  )
}
