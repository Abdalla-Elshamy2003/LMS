import { useEffect, useRef, useState } from 'react'
import { Clock, QrCode, RefreshCw } from 'lucide-react'
import api from '../../lib/api'
import { qrDataUrl } from '../../lib/qr'
import { fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { ErrorState, Modal, PageLoader, Tag } from '../../components/ui'
import { Ltr, PendingButton } from '../_shared'

const QR_SIZE = 240
const REFRESH_AT = 15 // seconds left; the replaced code still works until its own end, so nobody mid-scan is refused
const RETRY_EVERY = 10

/**
 * The rotating attendance QR a teacher puts on screen. It renews itself for as long as the dialog is open, and encodes
 * a URL, so a phone's own camera opens the check-in page.
 */
export default function QrModal({ session, onClose }) {
  const [qr, setQr] = useState(null)
  const [now, setNow] = useState(Date.now)
  const tried = useRef(0)
  const rotate = useAction(() => api.post(`/attendance/sessions/${session.id}/qr`).then(async ({ data }) => {
    const image = await qrDataUrl(`${window.location.origin}/app/checkin/${data.token}`, { width: QR_SIZE })
    // Counted from when it arrived, not from the server's clock, which may differ from this device's.
    return { data: { token: data.token, image, until: Date.now() + data.ttlSeconds * 1000 } }
  }), { onSuccess: setQr })
  const { run } = rotate
  const left = qr ? Math.max(0, Math.ceil((qr.until - now) / 1000)) : 0

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  useEffect(() => {
    if (qr && left > REFRESH_AT) return
    if (Date.now() - tried.current < RETRY_EVERY * 1000) return
    tried.current = Date.now()
    run()
  }, [qr, left, now, run])
  const refresh = () => { tried.current = Date.now(); run() }

  return (
    <Modal open onClose={onClose} title={`رمز الحضور — ${session.title}`} icon={QrCode} tone="mint"
      footer={qr && <PendingButton type="button" pending={rotate.pending} icon={RefreshCw} className="btn-soft" onClick={refresh}>رمز جديد دلوقتي</PendingButton>}>
      {!qr && rotate.error && <ErrorState message={rotate.error} onRetry={refresh} />}
      {!qr && !rotate.error && <PageLoader />}
      {qr && (
        <div className="flex flex-col items-center text-center">
          <div className={`rounded-2xl border-2 border-ink-900 bg-white p-3 ${left ? '' : 'opacity-30'}`}>
            <img src={qr.image} alt="رمز QR للحضور" width={QR_SIZE} height={QR_SIZE} className="h-60 w-60" />
          </div>
          <p className="mt-4 font-semibold text-ink-900">خلّي الطلاب يمسحوا الرمز بكاميرا الموبايل</p>
          <p className="mt-1 text-sm text-ink-600">الرمز بيتجدد لوحده طول ما الشاشة دي مفتوحة.</p>
          <p className="mt-3 max-w-full break-all rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">من غير كاميرا؟ اكتب: <Ltr className="font-mono font-semibold">{qr.token}</Ltr></p>
          {rotate.error && <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">الرمز ما اتجددش: {rotate.error} بنجرّب تاني لوحدنا.</p>}
          <Tag tone={left > REFRESH_AT ? 'success' : 'warning'} icon={Clock} className="mt-4"><span className="tabular">{fmtNum(left)}</span> ثانية</Tag>
        </div>
      )}
    </Modal>
  )
}
