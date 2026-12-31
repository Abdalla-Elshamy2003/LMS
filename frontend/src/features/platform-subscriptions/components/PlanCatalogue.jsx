import { EmptyState, ErrorState, Skeleton } from '../../../components/ui'

/**
 * The states every pricing surface shares: loading, failed (with retry, never old prices) and nothing published yet.
 * `resource` is usePlatformPlans(); the children render the plans once there are some.
 */
export default function PlanCatalogue({ resource, children, className = '' }) {
  const { data, loading, error, reload } = resource
  if (data == null && loading) {
    return (
      <div role="status" aria-label="جارٍ تحميل الخطط" className={`grid gap-6 sm:grid-cols-2 xl:grid-cols-4 ${className}`}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-80 w-full rounded-2xl" />)}
      </div>
    )
  }
  if (data == null && error) return <div className={`card ${className}`}><ErrorState message="تعذّر تحميل الخطط والأسعار." onRetry={reload} /></div>
  if (!data?.length) {
    return <div className={`card ${className}`}><EmptyState title="لا توجد خطط منشورة حالياً" hint="تواصل معنا وهنساعدك تختار الأنسب لحجمك." /></div>
  }
  return children(data)
}
