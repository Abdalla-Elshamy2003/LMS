import { useEffect, useState } from 'react'
import { CheckCircle2, Clock3, Mail, Phone, X } from 'lucide-react'
import api from '../../lib/api'
import { fmtMoney, timeAgo } from '../../lib/format'
import { apiErrorMessage } from '../../lib/apiError'
import { EmptyState, ErrorState, Section, Spinner, Tag } from '../../components/ui'
import { monthsLabel } from '../../lib/subscriptions'
import { ConfirmDialog, Paged } from '../_shared'
import ReasonDialog from '../payments/ReasonDialog'
import { METHOD_META } from '../../components/payments/PaymentIcon'

/**
 * Students waiting for the teacher to confirm their payment: subscriptions to a year and subject (and, from before
 * those existed, single courses). Once the money arrives the teacher opens it with one click — or sends a code; a
 * request that was never paid can be dropped.
 */
export default function PendingRequests({ onCount }) {
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [rejecting, setRejecting] = useState(null), [dropping, setDropping] = useState(null)
  // Both lists or an error: half a list would read as "nobody else is waiting".
  const load = () => Promise.all([
    api.get('/plans/requests').then((r) => r.data),
    api.get('/enrollments/pending').then((r) => r.data),
  ]).then(([plans, courses]) => { setLoadError(''); setRows([
    ...plans.map((p) => ({ key: `p${p.id}`, kind: 'plan', id: p.id, studentName: p.studentName, grade: p.grade, email: p.email, phone: p.phone,
      what: `اشتراك ${p.plan}${p.renewal ? ' (تجديد)' : ''}`, price: p.price, months: p.months, requestedAt: p.requestedAt,
      paid: p.paymentStatus === 'SUBMITTED' ? `دفع بـ${METHOD_META[p.paymentMethod]?.label || ''} — الإدارة بتراجعه` : null })),
    ...courses.map((c) => ({ key: `c${c.enrollmentId}`, kind: 'course', id: c.enrollmentId, studentName: c.studentName, grade: c.grade,
      email: c.email, phone: c.phone, what: `كورس ${c.courseTitle}`, price: c.price, requestedAt: c.requestedAt })),
  ].sort((a, b) => String(b.requestedAt).localeCompare(String(a.requestedAt)))) })
    .catch((e) => setLoadError(apiErrorMessage(e, 'تعذّر تحميل طلبات الاشتراك')))
  useEffect(() => { load() }, [])
  // The dashboard header shows how many wait; it reads the count from here instead of asking again.
  useEffect(() => { if (rows) onCount?.(rows.length) }, [rows, onCount])

  const closeDialogs = () => { setRejecting(null); setDropping(null) }
  const act = async (row, kind, reason) => {
    setBusy(row.key); setError('')
    try {
      if (row.kind === 'plan') {
        if (kind === 'activate') await api.post(`/plan-subscriptions/${row.id}/activate`)
        else await api.post(`/plan-subscriptions/${row.id}/reject`, { reason })
      } else if (kind === 'activate') await api.post(`/enrollments/${row.id}/activate`)
      else await api.delete(`/enrollments/${row.id}/request`)
      closeDialogs()
      await load()
      // The prices card shows how many subscribe and wait: let it catch up.
      window.dispatchEvent(new Event('manarah:subscriptions'))
    } catch (e) {
      setError(apiErrorMessage(e, 'تعذّر تنفيذ الطلب'))
    } finally {
      setBusy(null)
    }
  }

  if (!rows) {
    return loadError
      ? <Section title="طلبات اشتراك مستنية الدفع"><ErrorState message={loadError} onRetry={load} /></Section>
      : null
  }
  const inDialog = Boolean(rejecting || dropping)
  return (
    <Section title="طلبات اشتراك مستنية الدفع"
      description="أول ما توصلك الفلوس دوس «فعّل» والاشتراك يبدأ من النهارده، ويتفتحله كل كورسات السنة."
      action={rows.length > 0 && <Tag tone="warning" icon={Clock3}>{rows.length.toLocaleString('ar-EG')} طلب</Tag>}>
      {loadError && <div className="mb-3"><ErrorState message={loadError} onRetry={load} /></div>}
      {error && !inDialog && <p role="alert" className="mb-3 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
      {rows.length === 0 ? (
        <EmptyState compact topic="payments" title="مفيش طلبات مستنية دلوقتي." />
      ) : (
        <Paged items={rows} size={10} noun="طلب">
        {(shown) => <ul className="divide-y divide-ink-100">
          {shown.map((r) => (
            <li key={r.key} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold text-ink-900">{r.studentName} <span className="text-xs font-normal text-ink-500">· {r.grade || 'بدون سنة'}</span></p>
                <p className="mt-0.5 text-sm text-ink-600">
                  {r.what}
                  {r.price != null && <b className="text-brand-700"> · {fmtMoney(r.price)}{r.months ? ` / ${monthsLabel(r.months)}` : ''}</b>}
                </p>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
                  {r.email && <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1 hover:text-brand-700"><Mail size={12} aria-hidden="true" /> <bdi dir="ltr">{r.email}</bdi></a>}
                  {r.phone && <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 hover:text-brand-700"><Phone size={12} aria-hidden="true" /> <bdi dir="ltr">{r.phone}</bdi></a>}
                  {r.requestedAt && <span>{timeAgo(r.requestedAt)}</span>}
                </p>
                {r.paid && <Tag tone="brand" className="mt-1.5">{r.paid}</Tag>}
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busy === r.key} onClick={() => act(r, 'activate')} className="btn-primary">
                  {busy === r.key ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <CheckCircle2 size={16} aria-hidden="true" />} فعّل
                </button>
                <button type="button" disabled={busy === r.key} onClick={() => { setError(''); if (r.kind === 'plan') setRejecting(r); else setDropping(r) }} className="btn-ghost px-3.5" aria-label={`إلغاء طلب ${r.studentName}`}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>}
        </Paged>
      )}
      {rejecting && (
        <ReasonDialog title={`رفض طلب ${rejecting.studentName}`} suggestion="لسه ما وصلناش تحويل للاشتراك ده" pending={busy === rejecting.key} error={error}
          onConfirm={(reason) => act(rejecting, 'reject', reason)} onClose={closeDialogs}>
          <p>{rejecting.what}. لو الفلوس وصلت بعد كده يقدر يطلب تاني.</p>
        </ReasonDialog>
      )}
      {dropping && (
        <ConfirmDialog title={`تلغي طلب ${dropping.studentName}؟`} confirmLabel="الغي الطلب" pending={busy === dropping.key} error={error}
          onConfirm={() => act(dropping, 'reject')} onClose={closeDialogs}>
          <p>{dropping.what}</p>
        </ConfirmDialog>
      )}
    </Section>
  )
}
