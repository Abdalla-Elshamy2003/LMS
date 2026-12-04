import { useParams } from 'react-router-dom'
import { AlertTriangle, BadgeCheck, ShieldOff, WifiOff, XCircle } from 'lucide-react'
import StaffGateAction from './StaffGateAction'
import { VerificationState, useStudentVerification } from './useStudentVerification'
import { fmtDayTime } from '../../lib/format'
import { usePageMeta } from '../../lib/seo'
import ScanShell, { DetailList, EnrolledCourses, ScanOutcome, ScanPending } from '../gate/ScanShell'

const ENROLLMENT_LABELS = {
  ACTIVE: 'مقيّد',
  TRIAL: 'فترة تجريبية',
  PENDING_PAYMENT: 'في انتظار السداد',
}

/** What to say for every way a scan can end other than a verified profile. */
const FAILURES = {
  [VerificationState.INACTIVE]: { icon: ShieldOff, tone: 'warning', title: 'هذا الكارت غير فعّال' },
  [VerificationState.INVALID]: { icon: XCircle, tone: 'danger', title: 'رمز غير صالح', message: 'هذا الرمز غير معروف أو تم إلغاؤه. تأكد من مسح كارت الطالب الصحيح.' },
  [VerificationState.RATE_LIMITED]: { icon: AlertTriangle, tone: 'warning', title: 'محاولات كثيرة', message: 'تم تجاوز عدد المحاولات المسموح بها. انتظر قليلاً ثم حاول مرة أخرى.', retry: true },
  [VerificationState.ERROR]: { icon: WifiOff, tone: 'neutral', title: 'تعذّر الاتصال', message: 'حدثت مشكلة أثناء التحقق. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.', retry: true },
}

const inactiveMessage = (profile) =>
  `لم يعد هذا الكارت صالحاً للتحقق${profile?.institutionName ? ` لدى ${profile.institutionName}` : ''}. تواصل مع إدارة المنصة.`

/**
 * Public landing page for a student's QR code. Deliberately outside the authenticated layout: whoever
 * scans a card - a guard, a parent, another teacher - sees the verification result immediately and is
 * never sent to the login page.
 */
export default function StudentVerifyPage() {
  const { token } = useParams()
  const { state, profile, retry } = useStudentVerification(token)
  usePageMeta({ title: 'التحقق من كارت طالب', noindex: true })
  const failure = FAILURES[state]

  return (
    <ScanShell magnet={state === VerificationState.VERIFIED ? 'mint' : 'blue'}>
      {state === VerificationState.LOADING && <ScanPending label="جارٍ التحقق من الكود…" />}
      {state === VerificationState.VERIFIED && <VerifiedProfile profile={profile} token={token} />}
      {failure && (
        <ScanOutcome icon={failure.icon} tone={failure.tone} title={failure.title}
          message={state === VerificationState.INACTIVE ? inactiveMessage(profile) : failure.message}
          onRetry={failure.retry ? retry : undefined} />
      )}
    </ScanShell>
  )
}

function VerifiedProfile({ profile, token }) {
  return (
    <ScanOutcome icon={BadgeCheck} tone="success" title="كود صالح" message="تم التحقق من هوية الطالب">
      <DetailList className="mt-5" rows={[
        ['الطالب', profile.fullName],
        ['الكود', profile.studentCode, true],
        ['الصف', profile.grade],
        ['المرحلة', profile.gradeLevel],
        ['نظام التعليم', profile.educationType],
        ['الحالة', ENROLLMENT_LABELS[profile.enrollmentStatus] || profile.enrollmentStatus],
        ['الجهة', profile.institutionName],
        ['وقت المسح', fmtDayTime(profile.scannedAt)],
      ]} />
      <EnrolledCourses courses={profile.courses} />
      <StaffGateAction token={token} />
    </ScanOutcome>
  )
}
