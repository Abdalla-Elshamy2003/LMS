import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, Medal, Play, Sparkles, Trophy } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { HeroFact, Section, Skeleton } from '../../components/ui'
import { RateRing } from '../_shared'
import LearningHub from '../../components/LearningHub'
import StudentCatalog from '../student-catalog/StudentCatalog'
import DashboardBanner from './DashboardBanner'
import TodayBoard, { TodayRow } from './TodayBoard'
import { LEVEL_LABEL, STUDENT_RINGS, STUDENT_SHORTCUTS } from './dashboard.config'
import { fmtCount, ringColors } from './chartTheme'
import { useToday } from './useToday'
import { hubCopy } from '../learning/hub/hub.config'

/** The lesson to continue, read from the same `/learning` payload the library below uses. */
function NextLessonRow({ learning }) {
  if (learning.loading && !learning.data) return <li className="py-3"><Skeleton className="h-10 w-full" /></li>
  const next = (learning.data || []).find((c) => c.nextLessonId)
  if (!next) {
    return <TodayRow icon={BookOpen} title="استكشف الكورسات" meta="لا يوجد درس تالٍ في كورساتك الآن." to="/app/courses" cta="الكورسات" primary />
  }
  return (
    <TodayRow icon={Play} title={`كمّل تعلّمك: ${next.nextLessonTitle || next.summary.title}`} meta={next.summary.title}
      to={`/app/courses/${next.summary.id}?lesson=${next.nextLessonId}`} cta="كمّل الدرس" primary />
  )
}

export default function StudentDashboard({ user, data }) {
  const d = data?.dashboard || {}
  const g = data?.gamification || {}
  const today = useToday()
  const learning = useResource('/learning')
  const next = (learning.data || []).find((c) => c.nextLessonId)

  return (
    <div className="space-y-6">
      <DashboardBanner user={user} description={hubCopy('STUDENT').title}
        actions={(
          <Link to={next ? `/app/courses/${next.summary.id}?lesson=${next.nextLessonId}` : '/app/courses'} className="btn-primary">
            <Play size={16} aria-hidden="true" /> {next ? 'كمّل تعلّمك' : 'استكشف الكورسات'} <ArrowLeft size={15} aria-hidden="true" />
          </Link>
        )}>
        {d.rank != null && <HeroFact icon={Trophy} label="ترتيبك" value={`${fmtCount(d.rank)} من ${fmtCount(d.totalStudents)}`} />}
        {g.points != null && <HeroFact icon={Sparkles} label="نقاطك" value={`${fmtCount(g.points)} نقطة`} />}
        {LEVEL_LABEL[g.level] && <HeroFact icon={Medal} label="مستواك" value={LEVEL_LABEL[g.level]} />}
      </DashboardBanner>
      <TodayBoard today={today}>
        <NextLessonRow learning={learning} />
      </TodayBoard>

      <Section title="أرقامك">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {STUDENT_RINGS.map((ring) => (
            <li key={ring.key} className="flex flex-col items-center gap-2 text-center">
              <RateRing value={d[ring.key]} color={ringColors[ring.color]} />
              <span className="text-sm font-semibold text-ink-700">{ring.label}</span>
            </li>
          ))}
        </ul>
      </Section>

      {/* Their courses with this teacher, what waits for payment, and everything offered for their year. */}
      <StudentCatalog compact />
      <LearningHub compact resource={learning} />

      <nav aria-label="اختصارات" className="flex flex-wrap gap-2">
        {STUDENT_SHORTCUTS.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="btn-soft"><Icon size={16} aria-hidden="true" /> {label}</Link>
        ))}
      </nav>
    </div>
  )
}
