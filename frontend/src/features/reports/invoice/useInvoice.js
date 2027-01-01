import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { isOpen } from '../../payments/invoices'

/**
 * One invoice and the actions on it. While the invoice is open it checks back every 20s (only when the tab is
 * visible), and `now` ticks every 30s so the "time left" on a Fawry code stays current.
 */
export function useInvoice(id) {
  const navigate = useNavigate()
  const [inv, setInv] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [flash, setFlash] = useState('')
  const [now, setNow] = useState(Date.now())

  const load = useCallback(() => api.get(`/me/invoices/${id}`).then((r) => setInv(r.data)), [id])
  const reload = useCallback(() => { setError(''); return load().catch((e) => setError(apiErrorMessage(e, 'تعذّر تحميل الفاتورة'))) }, [load])
  useEffect(() => { reload() }, [reload])

  const open = isOpen(inv)
  useEffect(() => {
    if (!open) return undefined
    const t = setInterval(() => { if (document.visibilityState === 'visible') load().catch(() => {}) }, 20000)
    return () => clearInterval(t)
  }, [open, load])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const act = async (what, request, done) => {
    setBusy(what); setError(''); setFlash('')
    try {
      const { data } = await request()
      setInv(data)
      if (done) setFlash(done(data))
    } catch (e) { setError(apiErrorMessage(e, 'حصلت مشكلة، جرّب تاني')) } finally { setBusy('') }
  }
  const check = () => act('check', () => api.post(`/me/invoices/${id}/check`),
    (d) => (d.status === 'PAID' ? '' : 'لسه الدفع ما وصلناش من فوري. لو دفعت من شوية استنى — ساعات بياخد من نص ساعة لساعة.'))
  const renew = () => act('renew', () => api.post(`/me/invoices/${id}/renew`), (d) => {
    if (String(d.id) === String(id)) return 'طلعنالك كود جديد.'
    // The price changed since: the server closed this invoice and opened another.
    navigate(`/app/my-payments/${d.id}`, { replace: true })
    return 'السعر اتغيّر، فعملنالك فاتورة جديدة بالسعر الحالي. راجع المبلغ قبل ما تدفع.'
  })
  const cancel = () => act('cancel', () => api.post(`/me/invoices/${id}/cancel`))

  return { inv, setInv, error, busy, flash, setFlash, now, open, reload, check, renew, cancel }
}

/** Prints only the invoice sheet: print.css hides the app shell while this body class is set. */
export function printInvoice() {
  document.body.classList.add('printing-invoice')
  const done = () => { document.body.classList.remove('printing-invoice'); window.removeEventListener('afterprint', done) }
  window.addEventListener('afterprint', done)
  window.print()
}
