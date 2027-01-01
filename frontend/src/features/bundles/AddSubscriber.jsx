import { useId, useState } from 'react'
import { Search, UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { useDebounced } from '../../hooks/useDebounced'
import { Avatar, Card, ErrorState, SkeletonList, Tag } from '../../components/ui'
import { ConfirmDialog, Ltr } from '../_shared'
import SellBlocked from './SellBlocked'

/** Finds a student by name, phone, email or username and opens the package for them, without a code. */
export default function AddSubscriber({ bundle, onAdded, onGo }) {
  const id = useId()
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState(null)
  const term = useDebounced(q.trim(), 300)
  const ready = bundle.members.some((m) => m.open)
  const found = useResource(ready && term.length > 1 ? `/bundles/${bundle.id}/students` : null, { params: { q: term } })
  const grant = useAction((s) => api.post(`/bundles/${bundle.id}/subscribers`, s.userId ? { userId: s.userId } : { login: s.login }), {
    onSuccess: (sub) => { setPicked(null); setQ(''); onAdded(sub) },
  })
  const pick = (s) => { grant.clearError(); setPicked(s) }
  const searching = term.length > 1 && q.trim().length > 1

  return (
    <Card mark ink="mint" className="space-y-4">
      <div>
        <h2 className="section-title">فعّل الباقة لطالب</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-700">لو التحويل وصلك، تقدر تفتح الباقة للطالب على طول من غير كود.</p>
      </div>
      <SellBlocked bundle={bundle} onGo={onGo} />
      <div>
        <label htmlFor={id} className="label">دوّر على الطالب</label>
        <div className="relative max-w-xl">
          <Search size={17} aria-hidden="true" className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input id={id} type="search" autoComplete="off" className="input ps-11" value={q} disabled={!ready} onChange={(e) => setQ(e.target.value)} placeholder="الاسم أو التليفون أو الإيميل أو اسم المستخدم" />
        </div>
      </div>
      {searching && (
        <div aria-busy={found.loading || undefined}>
          {found.error && <ErrorState message={found.error} onRetry={found.reload} />}
          {!found.data && !found.error && <SkeletonList rows={3} className="h-12" />}
          {found.data?.length === 0 && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-ink-700" role="status">
              <p>مفيش طالب عند مدرسينك بالبيانات دي.</p>
              {!/\s/.test(term) && <button type="button" className="btn-soft btn-sm" onClick={() => pick({ login: term, fullName: term })}>جرّب الحساب اللي بيدخل بـ <Ltr>{term}</Ltr></button>}
            </div>
          )}
          {found.data?.length > 0 && (
            <ul className="max-w-3xl divide-y divide-ink-100 rounded-xl border border-ink-200 bg-white">
              {found.data.map((s) => (
                <li key={s.userId} className="flex flex-wrap items-center gap-3 px-3 py-2">
                  <Avatar name={s.fullName} size={34} />
                  <div className="min-w-[150px] flex-1">
                    <p className="text-sm font-semibold text-ink-900">{s.fullName}</p>
                    <p className="break-all text-xs text-ink-600"><Ltr>{s.login}</Ltr>{s.phone && <> · <Ltr>{s.phone}</Ltr></>}</p>
                  </div>
                  {s.subscribed ? <Tag tone="success">مشترك بالفعل</Tag>
                    : <button type="button" className="btn-soft btn-sm min-h-[44px]" onClick={() => pick(s)} aria-label={`فعّل الباقة لـ ${s.fullName}`}><UserPlus size={14} aria-hidden="true" />فعّل</button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {picked && (
        <ConfirmDialog tone="brand" icon={UserPlus} title={`تفعّل «${bundle.name}» لـ ${picked.fullName}؟`} confirmLabel="فعّل الباقة" pending={grant.pending} error={grant.error}
          onConfirm={() => grant.run(picked)} onClose={() => setPicked(null)}>
          <p>كل مدرسين الباقة وكورساتهم هيتفتحوا للطالب فوراً. اتأكد الأول إن التحويل وصل.</p>
        </ConfirmDialog>
      )}
    </Card>
  )
}
