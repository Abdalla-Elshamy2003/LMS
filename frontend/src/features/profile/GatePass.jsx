import { useEffect, useState } from 'react'
import { UserRound, Phone, BookOpen, GraduationCap, QrCode } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { qrDataUrl } from '../../lib/qr'
import { studentVerifyUrl } from '../student-verification/studentVerificationApi'
import { fmtDateTime } from '../../lib/format'
import { Tag } from '../../components/ui'
import InfoItem from './InfoItem'

const DIRECTION = { IN: { label: 'دخول', tone: 'success' }, OUT: { label: 'خروج', tone: 'warning' } }
const directionOf = (d) => DIRECTION[d] || DIRECTION.OUT

/**
 * The student's personal entry/exit pass. The QR encodes the public /student/verify/<token> URL so
 * any phone's ordinary camera app opens the verification page directly, without signing in; signed-in
 * staff get a one-tap gate action there. The token is minted server-side on first view.
 */
export default function GatePass() {
  const [pass, setPass] = useState(null)
  const [history, setHistory] = useState([])
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    api.get('/gate/my-pass')
      .then(async ({ data }) => {
        if (!live) return
        setPass(data)
        setQr(await qrDataUrl(studentVerifyUrl(data.token), { width: 260 }))
        const log = await api.get(`/gate/students/${data.studentId}/log`)
        if (live) setHistory(log.data)
      })
      .catch((e) => live && setError(apiErrorMessage(e, 'تعذّر تجهيز كارت الدخول')))
    return () => { live = false }
  }, [])

  if (error) return <section className="card p-5 text-sm text-ink-600" role="alert">{error}</section>
  if (!pass) return null
  const last = pass.lastDirection && directionOf(pass.lastDirection)

  return (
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
          <h3 className="section-title">كارت الدخول</h3>
          <Tag><bdi dir="ltr">{pass.code}</bdi></Tag>
          {last && <Tag tone={last.tone}>آخر حركة: {last.label} · {fmtDateTime(pass.lastAt)}</Tag>}
        </div>

        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <InfoItem icon={UserRound} label="الاسم" value={pass.fullName} />
          <InfoItem icon={GraduationCap} label="الصف" value={pass.grade || pass.gradeLevel || '—'} />
          <InfoItem icon={BookOpen} label="المدرسة" value={pass.school || '—'} />
          <InfoItem icon={Phone} label="رقم الهاتف" value={pass.phone || '—'} ltr={Boolean(pass.phone)} />
        </dl>

        <h4 className="mt-6 text-sm font-bold text-ink-800">آخر حركات الدخول والخروج</h4>
        {history.length === 0
          ? <p className="muted mt-2">لسه مفيش حركات مسجّلة.</p>
          : (
            <ul className="mt-2 divide-y divide-ink-100 rounded-xl border border-ink-200">
              {history.slice(0, 6).map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <span className={`font-bold ${h.direction === 'IN' ? 'text-emerald-700' : 'text-amber-700'}`}>{directionOf(h.direction).label}</span>
                  {/* With several teachers, each entry says whose class it was. */}
                  {h.teacher && <span className="min-w-0 flex-1 truncate text-center font-semibold text-ink-700">{h.teacher}</span>}
                  <span className="text-ink-600">{fmtDateTime(h.at)}</span>
                </li>
              ))}
            </ul>
          )}
      </div>
    </section>
  )
}
