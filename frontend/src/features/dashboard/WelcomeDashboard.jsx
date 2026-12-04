import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import DashboardBanner from './DashboardBanner'

const SECONDARY_LINK = 'btn bg-white/15 text-white hover:bg-white/25'

/** For roles without a dashboard of their own: a greeting and the three places most of them need. */
export default function WelcomeDashboard({ user }) {
  return (
    <DashboardBanner user={user} description="مرحباً بك في منصة دروس. يمكنك متابعة كل ما يخصّك من هنا.">
      <Link to="/app/courses" className="btn bg-white text-brand-800 hover:bg-brand-50">الكورسات <ArrowLeft size={16} aria-hidden="true" /></Link>
      <Link to="/app/exams" className={SECONDARY_LINK}>الامتحانات</Link>
      <Link to="/app/notifications" className={SECONDARY_LINK}>الإشعارات</Link>
    </DashboardBanner>
  )
}
