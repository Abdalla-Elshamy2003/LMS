import { Suspense, lazy } from 'react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { Resource, Skeleton } from '../components/ui'
import { ADMIN_DASHBOARD_ROLES, dashboardEndpoint } from '../features/dashboard/dashboard.config'

// One dashboard per role, each in its own chunk: a student's phone never downloads the admin's charts.
const AdminDashboard = lazy(() => import('../features/dashboard/AdminDashboard'))
const TeacherDashboard = lazy(() => import('../features/dashboard/TeacherDashboard'))
const StudentDashboard = lazy(() => import('../features/dashboard/StudentDashboard'))
const ParentDashboard = lazy(() => import('../features/dashboard/ParentDashboard'))
const WelcomeDashboard = lazy(() => import('../features/dashboard/WelcomeDashboard'))
const LearningHub = lazy(() => import('../components/LearningHub'))
const CenterHome = lazy(() => import('../features/center/CenterHome'))

const ROLE_DASHBOARD = {
  ...Object.fromEntries(ADMIN_DASHBOARD_ROLES.map((role) => [role, AdminDashboard])),
  TEACHER: TeacherDashboard,
  ASSISTANT: TeacherDashboard,
  STUDENT: StudentDashboard,
  PARENT: ParentDashboard,
  CONTENT_MANAGER: LearningHub,
  CENTER_ADMIN: CenterHome,
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-48 w-full rounded-2xl lg:col-span-2" />
        <Skeleton className="hidden h-48 w-full rounded-2xl lg:block" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
      </div>
      <Skeleton className="h-56 w-full rounded-2xl" />
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const View = ROLE_DASHBOARD[user.role] || WelcomeDashboard
  const endpoint = dashboardEndpoint(user.role)
  const resource = useResource(endpoint)
  const skeleton = <DashboardSkeleton />

  return (
    <Suspense fallback={skeleton}>
      {endpoint
        ? <Resource resource={resource} skeleton={skeleton}>{(data) => <View user={user} data={data} />}</Resource>
        : <View user={user} />}
    </Suspense>
  )
}
