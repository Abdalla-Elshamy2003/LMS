import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, CalendarClock, Clock3, Users } from 'lucide-react'
import { EmptyState, HeroFact, Section, StatTile } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import LearningHub from '../../components/LearningHub'
import DeskSummary from '../assistant/DeskSummary'
import PendingRequests from '../student-catalog/PendingRequests'
import DashboardBanner from './DashboardBanner'
import TodayBoard from './TodayBoard'
import { useToday } from './useToday'
import { hubCopy } from '../learning/hub/hub.config'
import { usePlatformSubscription } from '../platform-subscriptions/PlatformSubscriptionContext'
import { useCenterMemberships } from '../platform-subscriptions/CenterMembershipContext'
import SubscriptionAccessBanner from '../platform-subscriptions/components/SubscriptionAccessBanner'
import CenterInvitations from '../platform-subscriptions/components/CenterInvitations'

export default function TeacherDashboard({ user, data }) {
  const today = useToday()
  const courses = data.myCourses || []
  const [openRequests, setOpenRequests] = useState(null)
  // Designs 19 and 24, for the teacher themself (assistants share this dashboard but not these). Both read server data
  // with no endpoint yet: the banner renders nothing, and the center requests appear only once a data source is mounted.
  const { subscription } = usePlatformSubscription()
  const { invitations, memberships } = useCenterMemberships()
  const isTeacher = user.role === 'TEACHER'
  const hasMembershipData = invitations != null || memberships != null
  return (
    <div className="space-y-6">
      <DashboardBanner user={user} description={hubCopy('TEACHER').title}
        actions={<Link to="/app/courses" className="btn-primary"><BookOpen size={16} aria-hidden="true" /> كورساتي <ArrowLeft size={15} aria-hidden="true" /></Link>}>
        {today && !today.loading && !today.error && <HeroFact icon={CalendarClock} label="حصص النهارده" value={fmtNum(today.sessions.length)} />}
        {openRequests != null && <HeroFact icon={Clock3} label="طلبات مستنية" value={fmtNum(openRequests)} />}
        {data.students != null && <HeroFact icon={Users} label="طلابي" value={fmtNum(data.students)} />}
      </DashboardBanner>
      {isTeacher && <SubscriptionAccessBanner subscription={subscription} />}
      {isTeacher && hasMembershipData && <CenterInvitations invitations={invitations} memberships={memberships} />}
      <TodayBoard today={today} />
      <PendingRequests onCount={setOpenRequests} />
      <DeskSummary />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={BookOpen} tone="brand" label="كورساتي" value={data.courses} to="/app/courses" />
        <StatTile icon={Users} tone="mint" label="طلابي" value={data.students} to="/app/students" />
      </div>

      <Section title="كورساتي">
        {courses.length === 0 ? (
          <EmptyState topic="courses" title="لا توجد كورسات بعد" hint="أضف أول كورس من صفحة الكورسات ليظهر هنا مع عدد طلابه."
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
