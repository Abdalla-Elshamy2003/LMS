import { Link, Outlet, useLocation } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import ErrorBoundary from '../../components/ErrorBoundary'
import { EmptyState } from '../../components/ui'
import { mayOpenPage } from './navConfig'

/**
 * Every signed-in page passes here: a page of another role says so instead of failing request by request, and a page
 * that crashes keeps the menu around it. The server still decides what each role may read.
 */
export default function PageGate() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  if (!mayOpenPage(pathname, user.role)) {
    return (
      <div className="card">
        <EmptyState icon={LockKeyhole} title="الصفحة دي مش متاحة لحسابك"
          hint={`إنت داخل بحساب ${user.roleArabic || 'مختلف'}. لو محتاج الصفحة دي، كلم الإدارة أو ادخل بالحساب الصح.`}
          action={<Link to="/app" className="btn-primary">ارجع للرئيسية</Link>} />
      </div>
    )
  }
  return <ErrorBoundary key={pathname} inline><Outlet /></ErrorBoundary>
}
