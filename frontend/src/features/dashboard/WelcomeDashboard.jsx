import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import DashboardBanner from './DashboardBanner'

/** For roles without a dashboard of their own: a greeting and the three places most of them need. */
export default function WelcomeDashboard({ user }) {
  return (
    <DashboardBanner user={user} description="مرحباً بك في منصة دروس. يمكنك متابعة كل ما يخصّك من هنا."
      actions={(
        <>
          <Link to="/app/courses" className="btn-primary">الكورسات <ArrowLeft size={16} aria-hidden="true" /></Link>
          <Link to="/app/exams" className="btn-soft">الامتحانات</Link>
          <Link to="/app/notifications" className="btn-soft">الإشعارات</Link>
        </>
      )} />
  )
}
