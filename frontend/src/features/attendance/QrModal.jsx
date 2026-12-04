import { useEffect, useState } from 'react'
import { Clock, RefreshCw } from 'lucide-react'
import api from '../../lib/api'
import { qrDataUrl } from '../../lib/qr'
import { fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { ErrorState, Modal, PageLoader, Tag } from '../../components/ui'
import { PendingButton } from '../_shared'

const QR_SIZE = 240

/** The rotating attendance QR a teacher puts on screen. It encodes a URL, so a phone's own camera opens the check-in page. */
export default function QrModal({ session, onClose }) {
  const [qr, setQr] = useState(null)
  const [qrImg, setQrImg] = useState('')
  const [left, setLeft] = useState(0)
  const rotate = useAction(() => api.post(`/attendance/sessions/${session.id}/qr`), {
    onSuccess: async (data) => {
      setQr(data)
      setLeft(data.ttlSeconds)
      // Encode a URL a phone's native camera app can open directly — no in-app scanner needed.
      const url = `${window.location.origin}/app/checkin/${data.token}`
      setQrImg(await qrDataUrl(url, { width: QR_SIZE }))
    },
  })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { rotate.run() }, [])
  useEffect(() => { const id = setInterval(() => setLeft((l) => (l > 0 ? l - 1 : 0)), 1000); return () => clearInterval(id) }, [qr])

  return (
    <Modal open onClose={onClose} title={`رمز الحضور — ${session.title}`}>
      {!qr && rotate.error && <ErrorState message={rotate.error} onRetry={rotate.run} />}
      {!qr && !rotate.error && <PageLoader />}
      {qr && (
        <div className="flex flex-col items-center text-center">
          <div className="rounded-2xl border-2 border-ink-900 bg-white p-3">
            <div className="grid h-60 w-60 place-items-center">
              {qrImg && <img src={qrImg} alt="رمز QR للحضور" width={QR_SIZE} height={QR_SIZE} className="h-60 w-60" />}
            </div>
          </div>
          <p className="mt-4 font-semibold text-ink-900">امسح الرمز بكاميرا هاتفك لتسجيل الحضور</p>
          <p className="mt-1 text-sm text-ink-600">رمز ديناميكي يتغيّر كل دقيقتين لمنع الغش</p>
          {rotate.error && <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">{rotate.error}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Tag tone={left > 20 ? 'success' : 'danger'} icon={Clock}><span className="tabular">{fmtNum(left)}</span> ثانية</Tag>
            <PendingButton type="button" pending={rotate.pending} icon={RefreshCw} className="btn-ghost" onClick={() => rotate.run()}>تحديث الرمز</PendingButton>
          </div>
        </div>
      )}
    </Modal>
  )
}
