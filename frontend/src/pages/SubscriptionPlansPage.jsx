import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { ADMIN_ROLES } from '../lib/roles'
import { EmptyState, PageLoader } from '../components/ui'
import { useResource } from '../hooks/useResource'
import SubscriptionPlans from '../features/subscriptions/SubscriptionPlans'
import PageHero from '../components/shell/PageHero'

const ALLOWED = [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT']

export default function SubscriptionPlansPage() {
  const { user } = useAuth()
  const allowed = ALLOWED.includes(user?.role)
  const admin = ADMIN_ROLES.includes(user?.role)
  // Prices belong to a teacher page. A teacher without one (head office's school teachers) has nothing to price,
  // so they get the same explanation as on «صفحة المستر» instead of a server error with a retry that can't work.
  const academies = useResource(allowed && !admin ? '/academies' : null)
  if (!allowed) return <Navigate to="/app" replace />

  const needsAcademy = admin && !sessionStorage.getItem('manarah_academy')
  const noAcademy = !admin && Array.isArray(academies.data) && academies.data.length === 0
  if (!admin && academies.loading && !academies.data) return <PageLoader />

  return (
    <>
      <PageHero title="أسعار الاشتراك بالسنة"
        description="حدّد سعر ومدة كل سنة دراسية، وتابع المشتركين وأكواد الاشتراك من مكان واحد." />
      {needsAcademy ? (
        <div className="card">
          <EmptyState topic="courses" title="اختار صفحة المستر الأول" hint="عشان تعدّل اشتراكاتها."
            action={<Link to="/app/academy" className="btn-primary">صفحات المدرسين<ArrowLeft size={16} aria-hidden="true" /></Link>} />
        </div>
      ) : noAcademy ? (
        <div className="card">
          <EmptyState topic="courses" title="لسه مفيش صفحة باسمك"
            hint="أسعار الاشتراك بتتحدد لصفحة المستر. اطلب من الإدارة إنشاء صفحتك وربطها بحسابك، وبعدها تقدر تحدد سعر كل سنة هنا." />
        </div>
      ) : <SubscriptionPlans />}
    </>
  )
}
