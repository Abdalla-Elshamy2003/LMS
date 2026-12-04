import { Card, EmptyState, ErrorState, Skeleton } from '../../../components/ui'
import CertificateCard from '../../../components/CertificateCard'

export function CertificatesSkeleton({ columns = 'lg:grid-cols-2' }) {
  return (
    <div className={`grid gap-6 ${columns}`} role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" />
    </div>
  )
}

/** Certificates with their honest states: loading, failed, none yet, or the cards themselves. */
export default function CertificateList({ certs, loading, error, onRetry, emptyTitle, emptyHint, columns = 'lg:grid-cols-2' }) {
  if (loading) return <CertificatesSkeleton columns={columns} />
  if (error) return <div className="card"><ErrorState message={error} onRetry={onRetry} /></div>
  if (!certs || certs.length === 0) return <div className="card"><EmptyState topic="generic" title={emptyTitle} hint={emptyHint} /></div>
  return (
    <ul className={`grid gap-6 ${columns}`}>
      {certs.map((c) => <Card as="li" key={c.id} mark ink="sun" padding="p-4 sm:p-6"><CertificateCard cert={c} /></Card>)}
    </ul>
  )
}
