import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { ADMIN_ROLES } from '../lib/roles'
import { EmptyState } from '../components/ui'
import SubscriptionPlans from '../features/subscriptions/SubscriptionPlans'
import PageHero from '../components/shell/PageHero'

const ALLOWED = [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT']

export default function SubscriptionPlansPage() {
  const { user } = useAuth()
  if (!ALLOWED.includes(user?.role)) return <Navigate to="/app" replace />

  const needsAcademy = ADMIN_ROLES.includes(user.role) && !sessionStorage.getItem('manarah_academy')

  return (
    <>
      <PageHero title="أسعار الاشتراك بالسنة"
        description="حدّد سعر ومدة كل سنة دراسية، وتابع المشتركين وأكواد الاشتراك من مكان واحد." />
      {needsAcademy ? (
        <div className="card">
          <EmptyState topic="courses" title="اختار صفحة المستر الأول" hint="عشان تعدّل اشتراكاتها."
            action={<Link to="/app/academy" className="btn-primary">صفحات المدرسين<ArrowLeft size={16} aria-hidden="true" /></Link>} />
        </div>
      ) : <SubscriptionPlans />}
    </>
  )
}
