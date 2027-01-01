import { Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, BookOpen, GraduationCap, TrendingUp, Users, Wallet } from 'lucide-react'
import { ErrorState, HeroFact, Section, Skeleton, StatTile } from '../../components/ui'
import { ACADEMIC_STATUS, fmtMoney, fmtNum, fmtRate } from '../../lib/format'
import LearningHub from '../../components/LearningHub'
import PendingRequests from '../student-catalog/PendingRequests'
import DashboardBanner from './DashboardBanner'
import TodayBoard, { TodayRow } from './TodayBoard'
import { FollowUpStudents, RankedStudents } from './StudentRows'
import { NEEDS_FOLLOW_UP } from './dashboard.config'
import { emphasis } from './chartTheme'
import { useToday } from './useToday'
import { hubCopy } from '../learning/hub/hub.config'

// recharts stays out of the first dashboard paint: it loads only when an admin's chart is about to show.
const DistributionChart = lazy(() => import('./DistributionChart'))

const LEGEND = [
  { label: 'ضمن المستوى', color: emphasis.base },
  { label: 'بحاجة لمتابعة', color: emphasis.attention },
]

export default function AdminDashboard({ user, data }) {
  const accountant = user.role === 'ACCOUNTANT'
  const today = useToday(!accountant)
  // An answer without the admin figures is a failed load, not a platform with zero students and zero revenue.
  if (!data?.kpis) return <div className="card"><ErrorState message="تعذّر تحميل لوحة التحكم." onRetry={() => window.location.reload()} /></div>
  const k = data.kpis
  const followUp = data.atRiskStudents || []
  const distribution = Object.entries(data.academicDistribution || {}).map(([key, value]) => ({
    key, value, name: ACADEMIC_STATUS[key]?.label || key, attention: NEEDS_FOLLOW_UP.includes(key),
  }))
  // Inside a teacher's space the admin can open paid requests for that teacher, the same as the teacher.
  const insideTeacherSpace = Boolean(sessionStorage.getItem('manarah_academy'))

  return (
    <div className="space-y-6">
      <DashboardBanner user={user} description={accountant ? undefined : hubCopy(user.role).title}
        actions={accountant
          ? <Link to="/app/payments" className="btn-primary"><Wallet size={16} aria-hidden="true" /> المدفوعات <ArrowLeft size={15} aria-hidden="true" /></Link>
          : <Link to="/app/students" className="btn-primary"><Users size={16} aria-hidden="true" /> الطلاب <ArrowLeft size={15} aria-hidden="true" /></Link>}>
        {k.students != null && <HeroFact icon={Users} label="الطلاب" value={fmtNum(k.students)} />}
        {k.teachers != null && <HeroFact icon={GraduationCap} label="المدرسون" value={fmtNum(k.teachers)} />}
        {k.courses != null && <HeroFact icon={BookOpen} label="الكورسات" value={fmtNum(k.courses)} />}
      </DashboardBanner>
      <TodayBoard today={today}>
        {followUp.length > 0 && (
          <TodayRow icon={AlertTriangle} tone="danger" title="طلاب بحاجة لمتابعة"
            meta={followUp.slice(0, 3).map((s) => s.name).join('، ')} to={accountant ? undefined : '/app/students'} cta="الطلاب" />
        )}
        {Number(k.outstanding) > 0 && (
          <TodayRow icon={Wallet} tone="warning" title={`متأخرات لم تُحصَّل: ${fmtMoney(k.outstanding)}`} to="/app/payments" cta="المدفوعات" />
        )}
      </TodayBoard>

      {insideTeacherSpace && !accountant && <PendingRequests />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile icon={Users} tone="brand" label="إجمالي الطلاب" value={k.students} format={fmtNum}
          hint={k.managedTeacherPages > 0 ? 'من غير طلاب صفحات المدرسين، دول في «لوحة التحكم»' : undefined} />
        <StatTile icon={GraduationCap} tone="grape" label="المدرسون" value={k.teachers} format={fmtNum} />
        <StatTile icon={BookOpen} tone="mint" label="الكورسات" value={k.courses} format={fmtNum} />
        <StatTile icon={TrendingUp} tone="success" label="متوسط الأداء" value={k.avgOverall} format={fmtRate} hint={k.avgOverall == null ? 'لسه مفيش بيانات' : undefined} />
        <StatTile icon={Wallet} tone="sun" label="محصّل الفواتير" value={k.collected} format={fmtMoney} hint="الاشتراكات والدفع أونلاين في صفحة «المدفوعات»" />
        <StatTile icon={AlertTriangle} tone="danger" label="متأخرات الفواتير" value={k.outstanding} format={fmtMoney} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="التوزيع الأكاديمي" description="عدد الطلاب في كل مستوى حسب الأداء">
          <Suspense fallback={<Skeleton className="h-60 w-full" />}>
            <DistributionChart data={distribution} />
          </Suspense>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600">
            {LEGEND.map((l) => (
              <li key={l.label} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />{l.label}
              </li>
            ))}
          </ul>
        </Section>

        <div>
          <h2 className="section-title mb-3">الأعلى أداءً</h2>
          <RankedStudents students={(data.topStudents || []).slice(0, 5)}
            empty={{ title: 'لا توجد نتائج بعد', hint: 'يظهر الترتيب هنا بعد تسجيل درجات الطلاب.' }} />
        </div>

        <div>
          <h2 className="section-title mb-3">طلاب بحاجة لمتابعة</h2>
          <FollowUpStudents students={followUp.slice(0, 6)} empty={k.avgOverall == null
            ? { title: 'لسه مفيش نتايج', hint: 'اللي محتاج متابعة بيظهر هنا بعد ما تتسجل درجات.' }
            : { title: 'لا يوجد طلاب متعثرون' }} />
        </div>
      </div>

      {!accountant && <LearningHub compact />}
    </div>
  )
}
