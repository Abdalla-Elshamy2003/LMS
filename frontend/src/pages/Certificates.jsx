import { useAuth } from '../lib/auth'
import PageHero from '../components/shell/PageHero'
import CertificateList from '../features/reports/certificates/CertificateList'
import StaffCertificates from '../features/reports/certificates/StaffCertificates'
import { useCertificates } from '../features/reports/certificates/useCertificates'

const STAFF_ISSUERS = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER']

const OWN_VIEWS = {
  STUDENT: { kind: 'mine', emptyTitle: 'لا توجد شهادات بعد', emptyHint: 'ستظهر شهاداتك هنا فور إصدارها' },
  PARENT: { kind: 'children', emptyTitle: 'لا توجد شهادات لأبنائك بعد' },
}

function OwnCertificates({ kind, emptyTitle, emptyHint }) {
  const { certs, loading, error, reload } = useCertificates(kind)
  return <CertificateList certs={certs} loading={loading} error={error} onRetry={reload} emptyTitle={emptyTitle} emptyHint={emptyHint} />
}

export default function Certificates() {
  const { user } = useAuth()
  const own = OWN_VIEWS[user.role]
  return (
    <>
      <PageHero />
      {own ? <OwnCertificates {...own} /> : <StaffCertificates canIssue={STAFF_ISSUERS.includes(user.role)} />}
    </>
  )
}
