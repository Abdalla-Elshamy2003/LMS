import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import DashboardBanner from './DashboardBanner'
import { mayOpenPage } from '../navigation/navConfig'

const SHORTCUTS = [
  { to: '/app/support', label: 'الاستفسارات والشكاوى' },
  { to: '/app/payments', label: 'المدفوعات' },
  { to: '/app/exams', label: 'الامتحانات' },
  { to: '/app/courses', label: 'الكورسات' },
  { to: '/app/notifications', label: 'الإشعارات' },
]

/** For roles without a dashboard of their own: a greeting and the first three places that role can open. */
export default function WelcomeDashboard({ user }) {
  const shortcuts = SHORTCUTS.filter((s) => mayOpenPage(s.to, user.role)).slice(0, 3)
  return (
    <DashboardBanner user={user} description="مرحباً بك في منصة دروس. يمكنك متابعة كل ما يخصّك من هنا."
      actions={(
        <>
          {shortcuts.map((s, i) => (
            <Link key={s.to} to={s.to} className={i === 0 ? 'btn-primary' : 'btn-soft'}>{s.label}{i === 0 && <ArrowLeft size={16} aria-hidden="true" />}</Link>
          ))}
        </>
      )} />
  )
}
