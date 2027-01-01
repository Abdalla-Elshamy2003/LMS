import { useEffect, useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { ArrowLeft, LogIn, LogOut, XCircle } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtDayTime } from '../lib/format'
import { apiErrorMessage } from '../lib/apiError'
import { usePageMeta } from '../lib/seo'
import { TeacherBadge, TeacherChoices } from '../features/gate/ScanTeacher'
import { Notice } from '../features/_shared'
import ScanShell, { DetailList, EnrolledCourses, ScanOutcome, ScanPending } from '../features/gate/ScanShell'

/**
 * Where a scanned student pass lands. A staff phone's native camera opens this URL directly, so
 * there's no in-app scanner to build. Whether this counts as an arrival or a departure is decided
 * by the server from the student's previous scan — never chosen here.
 */
export default function GateScan() {
  const { token } = useParams()
  const { user, loading } = useAuth()
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  usePageMeta({ title: 'تسجيل دخول وخروج', noindex: true })

  // academyId is only sent after the server asked which of the scanner's teachers to record the attendance with.
  const scan = (academyId) => {
    setBusy(true); setError('')
    api.post(`/gate/scan/${token}`, null, { params: academyId ? { academyId } : {} })
      .then((r) => setResult(r.data))
      .catch((e) => setError(apiErrorMessage(e, 'تعذّر تسجيل الحركة')))
      .finally(() => setBusy(false))
  }
  useEffect(() => {
    if (loading || !user) return
    scan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, token])

  // Older QR codes point here. Someone who is not signed in is a member of the public scanning a card,
  // not staff - show them the public verification page instead of a login wall.
  if (!loading && !user) return <Navigate to={`/student/verify/${encodeURIComponent(token)}`} replace />

  const entering = result?.direction === 'IN'
  const choosing = result?.choices?.length > 0
  return (
    <ScanShell magnet={entering ? 'mint' : 'sun'}
      footer={<>
        <Link to="/app/gate-log" className="btn-primary">سجل الدخول والخروج <ArrowLeft size={16} aria-hidden="true" /></Link>
        <Link to="/app" className="btn-ghost">الرئيسية</Link>
      </>}>
      {busy ? <ScanPending label="جارٍ تسجيل الحركة…" />
        : error ? <ScanOutcome icon={XCircle} tone="danger" title="تعذّر التسجيل" message={error} onRetry={() => scan()} />
        : choosing ? <TeacherChoices result={result} onPick={scan} busy={busy} />
        : result && (
          <ScanOutcome icon={entering ? LogIn : LogOut} tone={entering ? 'success' : 'warning'} title={result.message} message={fmtDayTime(result.at)}>
            <Notice tone="warning" className="mt-5 text-start">{result.warning}</Notice>
            <TeacherBadge teacher={result.teacher} className="mt-5" />
            <DetailList className="mt-5" rows={[
              ['الطالب', result.fullName],
              ['الكود', result.code, true],
              ['الصف', result.grade || result.courses?.find((c) => c.year)?.year || '—'],
              ['رقم الهاتف', result.phone || '—', Boolean(result.phone)],
            ]} />
            <EnrolledCourses courses={result.courses} />
          </ScanOutcome>
        )}
    </ScanShell>
  )
}
