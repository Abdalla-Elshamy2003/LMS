import { useState } from 'react'
import { UserPlus, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Field, Tag } from '../../components/ui'
import { DataTable, Ltr, Notice, PendingButton, useConfirm } from '../_shared'

const EMPTY = { title: 'لسه مفيش مشتركين', hint: 'ادّي الطالب كود، أو فعّل له الباقة بالإيميل أو اسم المستخدم.' }
const SOURCE_LABEL = { CODE: 'بكود' }

const COLUMNS = [
  {
    key: 'fullName', header: 'الطالب', primary: true, sortable: true,
    cell: (s) => (
      <>
        <p className="font-semibold text-ink-900">{s.fullName}</p>
        <p className="text-xs text-ink-600"><Ltr>{s.login}</Ltr></p>
      </>
    ),
  },
  {
    key: 'status', header: 'الحالة', sortable: true,
    cell: (s) => (s.status === 'ACTIVE'
      ? <Tag tone="success">نشط · {SOURCE_LABEL[s.source] || 'من الإدارة'}</Tag>
      : <Tag tone="neutral">ملغي</Tag>),
  },
]

/** Who has the package, and subscribing a student directly by the email or username they sign in with. */
export default function PackageSubscribers({ bundle, onChange }) {
  const subscribers = useResource(`/bundles/${bundle.id}/subscribers`)
  const [login, setLogin] = useState('')
  const [done, setDone] = useState('')
  const [ask, dialog] = useConfirm()
  const act = useAction((request) => request(), {
    onSuccess: (_res, _request, message, after) => { subscribers.reload(); onChange?.(); setDone(message); after?.() },
  })
  const run = (request, message, after) => { setDone(''); act.run(request, message, after) }
  const active = (subscribers.data || []).filter((s) => s.status === 'ACTIVE').length

  const subscribe = (e) => {
    e.preventDefault()
    run(() => api.post(`/bundles/${bundle.id}/subscribers`, { login }), 'اتفعّلت الباقة للطالب', () => setLogin(''))
  }
  const cancel = (s) => {
    ask({
      title: `تلغي باقة ${s.fullName}؟`, text: 'الكورسات اللي فتحتها الباقة هتتقفل، إلا اللي مشترك فيها بطريقة تانية.', label: 'الغي الاشتراك',
      onConfirm: () => run(() => api.delete(`/bundles/subscriptions/${s.id}`), 'اتلغى الاشتراك'),
    })
  }

  return (
    <section className="space-y-4">
      {dialog}
      <div>
        <h2 className="section-title">المشتركين في الباقة <span className="text-sm font-semibold text-ink-600">· {fmtNum(active)} نشط</span></h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-600">أو اشترك للطالب مباشرة بالإيميل أو اسم المستخدم اللي بيدخل بيه.</p>
      </div>
      <form onSubmit={subscribe} className="flex flex-wrap items-end gap-3">
        <Field label="إيميل الطالب أو اسم المستخدم" className="min-w-[220px] flex-1">
          {(p) => <input {...p} dir="ltr" autoComplete="off" className="input" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="student@example.com" />}
        </Field>
        <PendingButton pending={act.pending} disabled={!login.trim()} icon={UserPlus}>تفعيل</PendingButton>
      </form>
      <Notice tone="success">{done}</Notice>
      <Notice tone="danger">{act.error}</Notice>
      <DataTable caption={`مشتركين باقة ${bundle.name}`} columns={COLUMNS} rows={subscribers.data}
        loading={subscribers.loading} error={subscribers.error} onRetry={subscribers.reload} empty={EMPTY} topic="students" maxHeight="max-h-80" dense
        rowActions={(s) => [
          { label: 'إلغاء الاشتراك', icon: XCircle, danger: true, hidden: s.status !== 'ACTIVE', onClick: () => cancel(s) },
        ]} />
    </section>
  )
}
