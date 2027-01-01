import { useState } from 'react'
import { CheckCircle2, QrCode } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { PendingButton } from '../_shared'
import { checkInText } from './sessionForm'

/**
 * Two ways in: scan the teacher's real QR with a phone camera (opens /checkin/:token directly),
 * or — same device as the display, or the teacher reads the code aloud — type it here.
 */
export default function CheckInModal({ session, onClose }) {
  const [token, setToken] = useState('')
  const [missing, setMissing] = useState(false)
  const [result, setResult] = useState(null)
  const checkIn = useAction((code) => api.post('/attendance/check-in', { token: code }), { onSuccess: setResult })

  const submit = (e) => {
    e.preventDefault()
    const code = token.trim()
    setMissing(!code)
    if (code) checkIn.run(code)
  }

  return (
    <Modal open onClose={onClose} title={`تسجيل الحضور — ${session.title}`} icon={QrCode} tone="mint"
      footer={result
        ? <button type="button" onClick={onClose} className="btn-primary">تم</button>
        : (
          <>
            <PendingButton form="check-in-form" pending={checkIn.pending}>تسجيل الحضور</PendingButton>
            <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
          </>
        )}>
      {result ? (
        <div className="flex flex-col items-center py-4 text-center" role="status">
          <CheckCircle2 size={56} aria-hidden="true" className="text-emerald-600" />
          <h3 className="mt-3 font-display text-lg font-extrabold text-ink-900">{result.already ? 'حضورك متسجل قبل كده' : 'تم تسجيل حضورك بنجاح'}</h3>
          <p className="mt-1 text-sm text-ink-600">{checkInText(result)}</p>
        </div>
      ) : (
        <form id="check-in-form" onSubmit={submit} noValidate className="space-y-4">
          <p className="text-sm text-ink-600">امسح رمز QR المعروض من المدرس بكاميرا هاتفك، أو اكتب الرمز يدوياً هنا:</p>
          <Field label="رمز الحضور" error={missing ? 'اكتب رمز الحضور' : checkIn.error}>
            {(p) => <input {...p} value={token} onChange={(e) => setToken(e.target.value)} className="input font-mono" placeholder="مثال: 12.a1b2c3d4e5f6..." dir="ltr" autoComplete="off" />}
          </Field>
        </form>
      )}
    </Modal>
  )
}
