import { useEffect, useState } from 'react'
import { Receipt } from 'lucide-react'
import api from '../../lib/api'
import { Modal, Skeleton } from '../../components/ui'
import { Notice } from '../_shared'

/**
 * The receipt is private: fetched with the admin's session, never through a public link. It arrives as a blob that
 * must be released again, which is why this one loads by hand instead of through `useResource`.
 */
export default function ReceiptModal({ payment, onClose }) {
  const [url, setUrl] = useState(null), [error, setError] = useState('')
  useEffect(() => {
    let objectUrl
    api.get(`/admin/payments/${payment.id}/receipt`, { responseType: 'blob' })
      .then((r) => { objectUrl = URL.createObjectURL(r.data); setUrl(objectUrl) })
      .catch(() => setError('تعذّر فتح الإيصال'))
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [payment.id])
  return (
    <Modal open onClose={onClose} title={`إيصال ${payment.studentName}`} icon={Receipt}>
      {error ? <Notice tone="danger">{error}</Notice>
        : !url ? <div role="status" aria-label="جارٍ تحميل الإيصال"><Skeleton className="h-72 w-full" /></div>
          : <img src={url} alt="إيصال التحويل" className="mx-auto rounded-2xl" />}
    </Modal>
  )
}
