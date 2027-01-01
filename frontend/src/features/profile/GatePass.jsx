import { useEffect, useState } from 'react'
import { UserRound, Phone, BookOpen, GraduationCap, QrCode } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { qrDataUrl } from '../../lib/qr'
import { studentVerifyUrl } from '../student-verification/studentVerificationApi'
import { fmtDateTime } from '../../lib/format'
import { Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import InfoItem from './InfoItem'

const DIRECTION = { IN: { label: 'دخول', tone: 'success' }, OUT: { label: 'خروج', tone: 'warning' } }
const directionOf = (d) => DIRECTION[d] || DIRECTION.OUT

const HISTORY_COLUMNS = [
  { key: 'direction', header: 'الحركة', primary: true, cell: (h) => <Tag tone={directionOf(h.direction).tone}>{directionOf(h.direction).label}</Tag> },
  // With several teachers, each entry says whose class it was.
  { key: 'teacher', header: 'الحصة', cell: (h) => h.teacher || '—' },
  { key: 'at', header: 'الوقت', cell: (h) => fmtDateTime(h.at) },
]

/**
 * The student's personal entry/exit pass. The QR encodes the public /student/verify/<token> URL so
 * any phone's ordinary camera app opens the verification page directly, without signing in; signed-in
 * staff get a one-tap gate action there. The token is minted server-side on first view.
 */
export default function GatePass() {
  const [pass, setPass] = useState(null)
  const [history, setHistory] = useState([])
  const [historyError, setHistoryError] = useState('')
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    api.get('/gate/my-pass')
      .then(async ({ data }) => {
        if (!live) return
        setPass(data)
        setQr(await qrDataUrl(studentVerifyUrl(data.token), { width: 260 }))
        // The pass is what the student came for: a failed history is said under it, never instead of it.
        api.get(`/gate/students/${data.studentId}/log`)
          .then((log) => live && setHistory(log.data))
          .catch((e) => live && setHistoryError(apiErrorMessage(e, 'سجل الحركات ما اتحملش')))
      })
      .catch((e) => live && setError(apiErrorMessage(e, 'تعذّر تجهيز كارت الدخول')))
    return () => { live = false }
  }, [])

  if (error) return <section className="card p-5 text-sm text-ink-600" role="alert">{error}</section>
  if (!pass) return null
  const last = pass.lastDirection && directionOf(pass.lastDirection)

  return (
    <div className="space-y-3">
      <section className="card grid gap-6 p-5 sm:p-6 lg:grid-cols-[260px_1fr]">
        <div className="text-center">
          <div className="mx-auto max-w-[260px] rounded-2xl border border-ink-200 bg-white p-4">
            {qr ? <img src={qr} alt="كود الدخول الخاص بك" width="220" height="220" className="mx-auto w-full max-w-[220px]" /> : <div className="skeleton mx-auto aspect-square w-full max-w-[220px]" aria-hidden="true" />}
          </div>
          <p className="mt-3 text-xs leading-6 text-ink-500">اعرض الكود ده عند الدخول والخروج.<br />كود ثابت خاص بيك.</p>
          {qr && <a href={qr} download={`gate-pass-${pass.code}.png`} className="btn-soft mt-3 w-full"><QrCode size={16} aria-hidden="true" />تحميل الكود</a>}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="section-title">كارت الدخول</h2>
            <Tag><bdi dir="ltr">{pass.code}</bdi></Tag>
            {last && <Tag tone={last.tone}>آخر حركة: {last.label} · {fmtDateTime(pass.lastAt)}</Tag>}
          </div>

          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <InfoItem icon={UserRound} label="الاسم" value={pass.fullName} />
            <InfoItem icon={GraduationCap} label="الصف" value={pass.grade || pass.gradeLevel || '—'} />
            <InfoItem icon={BookOpen} label="المدرسة" value={pass.school || '—'} />
            <InfoItem icon={Phone} label="رقم الهاتف" value={pass.phone || '—'} ltr={Boolean(pass.phone)} />
          </dl>
        </div>
      </section>
      <h2 className="section-title pt-2">آخر حركات الدخول والخروج</h2>
      <DataTable caption="آخر حركات الدخول والخروج" columns={HISTORY_COLUMNS} rows={history.slice(0, 6)} error={historyError} topic="attendance"
        empty={{ title: 'لسه مفيش حركات مسجّلة.' }} dense maxHeight={null} />
    </div>
  )
}
