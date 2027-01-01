import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, WifiOff, XCircle } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import { fmtDate } from '../lib/format'
import ScanShell, { DetailList, ScanOutcome, ScanPending } from '../features/gate/ScanShell'

/** Public page a certificate's QR code resolves to — no auth required. */
export default function VerifyCertificate() {
  const { code } = useParams()
  const { data: result, loading, error, reload } = useResource(`/public/verify-certificate/${code}`)
  usePageMeta({ title: 'التحقق من شهادة', description: 'تأكد من صحة شهادة صادرة من منصة دروس عن طريق رمز التحقق.', path: `/verify/${code}`, noindex: true })

  return (
    <ScanShell magnet={result?.valid ? 'mint' : 'blue'}
      footer={<Link to="/" className="btn-ghost"><ArrowLeft size={16} aria-hidden="true" /> العودة للرئيسية</Link>}>
      {loading && !result ? <ScanPending label="جارٍ التحقق من الشهادة…" />
        : result?.valid ? (
          <ScanOutcome icon={BadgeCheck} tone="success" title="شهادة موثّقة وصحيحة">
            <DetailList className="mt-6" rows={[
              ['اسم الطالب', result.studentName],
              ['صادرة من', result.issuer],
              ['الكورس', result.courseTitle],
              ['التقدير', result.grade],
              ['تاريخ الإصدار', fmtDate(result.issuedAt)],
              ['الرقم التسلسلي', result.serial, true],
            ]} />
          </ScanOutcome>
        ) : error && !result ? (
          <ScanOutcome icon={WifiOff} tone="neutral" title="تعذّر التحقق من الرمز"
            message="لم يتم العثور على شهادة بهذا الرمز، أو تعذّر الاتصال. راجع الرمز وحاول مرة أخرى." onRetry={reload} />
        ) : (
          <ScanOutcome icon={XCircle} tone="danger" title="رمز غير صالح" message="لم يتم العثور على شهادة بهذا الرمز." />
        )}
    </ScanShell>
  )
}
