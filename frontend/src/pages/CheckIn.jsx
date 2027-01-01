import { useEffect, useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, XCircle } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/apiError'
import { usePageMeta } from '../lib/seo'
import { checkInText } from '../features/attendance/sessionForm'
import ScanShell, { ScanOutcome, ScanPending } from '../features/gate/ScanShell'

/**
 * Where a scanned attendance QR lands (see AttendanceService's rotateQr URL). A phone's native
 * camera app decodes the QR straight into this URL — no in-app camera/scanner code needed.
 * Requires login first (attendance ownership is resolved from the authenticated session, never
 * from the URL), so an unauthenticated scan redirects through /login and back here.
 */
export default function CheckIn() {
  const { token } = useParams()
  const { user, loading: authLoading } = useAuth()
  const [result, setResult] = useState(null)
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(true)
  usePageMeta({ title: 'تسجيل الحضور', noindex: true })

  // Checking in is a write that happens once, on arrival: the scan itself is the student's action.
  useEffect(() => {
    if (authLoading || !user) return
    api.post('/attendance/check-in', { token })
      .then((r) => setResult(r.data))
      .catch((e) => setErr(apiErrorMessage(e, 'تعذّر تسجيل الحضور')))
      .finally(() => setSubmitting(false))
  }, [authLoading, user, token])

  if (!authLoading && !user) {
    return <Navigate to={`/login?returnTo=${encodeURIComponent(`/app/checkin/${token}`)}`} replace />
  }

  const late = result?.status === 'LATE'
  return (
    <ScanShell magnet={result ? 'mint' : 'blue'}
      footer={<Link to="/app/attendance" className="btn-ghost"><ArrowLeft size={16} aria-hidden="true" /> الذهاب لصفحة الحضور</Link>}>
      {authLoading || submitting ? <ScanPending label="جارٍ تسجيل حضورك…" />
        : result ? (
          <ScanOutcome icon={late ? Clock : CheckCircle2} tone={late ? 'warning' : 'success'} title={result.already ? 'حضورك متسجل قبل كده' : 'تم تسجيل حضورك بنجاح'}
            message={checkInText(result)} />
        ) : (
          <ScanOutcome icon={XCircle} tone="danger" title="تعذّر تسجيل الحضور" message={err} />
        )}
    </ScanShell>
  )
}
