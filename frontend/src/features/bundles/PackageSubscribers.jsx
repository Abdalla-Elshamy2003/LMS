import { useState } from 'react'
import { Download, RotateCcw, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { downloadCsv } from '../../lib/csv'
import { fmtDate, fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { DataTable, FilterBar, FilterChips, Ltr, Notice, Pagination, PendingButton, useConfirm } from '../_shared'
import AddSubscriber from './AddSubscriber'
import { statusOptions } from './bundles.config'
import { fetchAll, usePackageList } from './usePackageList'

const LABELS = { ACTIVE: 'نشط', CANCELLED: 'ملغي' }
const sourceOf = (s) => (s.source === 'CODE' ? 'بكود' : 'من الإدارة')

const COLUMNS = [
  {
    key: 'fullName', header: 'الطالب', primary: true,
    cell: (s) => <><p className="font-semibold text-ink-900">{s.fullName}</p><p className="break-all text-xs text-ink-600"><Ltr>{s.login}</Ltr></p></>,
  },
  {
    key: 'status', header: 'الحالة',
    cell: (s) => (
      <>
        <Tag tone={s.status === 'ACTIVE' ? 'success' : 'neutral'}>{LABELS[s.status] || s.status}</Tag>
        {s.cancelledAt && <span className="mt-1 block text-xs text-ink-600">{fmtDate(s.cancelledAt)}</span>}
      </>
    ),
  },
  { key: 'source', header: 'اشترك إزاي', cell: (s) => <>{sourceOf(s)}{s.code && <Ltr className="block font-mono text-xs text-ink-600">{s.code}</Ltr>}</> },
  { key: 'createdAt', header: 'من يوم', cell: (s) => fmtDate(s.createdAt) },
]

/** Who has the package and how they got it; subscribing a student by hand, ending a subscription and bringing it back. */
export default function PackageSubscribers({ bundle, onChange, onGo }) {
  const url = `/bundles/${bundle.id}/subscribers`
  const list = usePackageList(url)
  const [done, setDone] = useState('')
  const [ask, dialog] = useConfirm()
  const settled = (message) => { setDone(message); list.reload(); onChange() }

  const cancel = useAction((s) => api.delete(`/bundles/subscriptions/${s.id}`), { onSuccess: (_res, s) => settled(`اتلغى اشتراك ${s.fullName}`) })
  const restore = useAction((s) => api.post(url, { userId: s.userId }), { onSuccess: (_res, s) => settled(`اترجّع اشتراك ${s.fullName}`) })
  const exportAll = useAction(() => fetchAll(url, { q: list.q.trim(), status: list.status }), {
    fallback: 'تعذّر تجهيز الملف. جرّب تاني.',
    onSuccess: (rows) => downloadCsv(`${bundle.slug}-subscribers.csv`, ['الطالب', 'الدخول', 'الحالة', 'اشترك إزاي', 'الكود', 'من يوم', 'اتلغى يوم'],
      rows.map((s) => [s.fullName, s.login, LABELS[s.status] || s.status, sourceOf(s), s.code, s.createdAt?.slice(0, 10), s.cancelledAt?.slice(0, 10)])),
  })
  const askThen = (action, s, asked) => ask({ ...asked, onConfirm: () => { setDone(''); cancel.clearError(); restore.clearError(); action.run(s) } })
  const busy = cancel.pending || restore.pending

  return (
    <section className="space-y-4" aria-label="المشتركين في الباقة">
      {dialog}
      <AddSubscriber bundle={bundle} onGo={onGo} onAdded={(s) => { list.clear(); settled(`اتفعّلت الباقة لـ ${s.fullName}`) }} />
      <FilterBar search={{ value: list.q, onChange: list.setQ, placeholder: 'ابحث في المشتركين بالاسم أو الإيميل أو التليفون' }}
        actions={list.data?.total > 0 && <PendingButton type="button" className="btn-ghost btn-sm" pending={exportAll.pending} icon={Download} onClick={() => exportAll.run()}>نزّلهم Excel</PendingButton>}>
        <FilterChips label="حالة الاشتراك" value={list.status} onChange={list.setStatus} options={statusOptions(LABELS, list.counts, fmtNum)} />
      </FilterBar>
      <Notice tone="success">{done}</Notice>
      <Notice tone="danger">{cancel.error || restore.error || exportAll.error}</Notice>
      <DataTable caption={`المشتركين في ${bundle.name}`} columns={COLUMNS} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload}
        pageSize={null} maxHeight={null} footer={list.paging && <Pagination {...list.paging} />}
        empty={list.filtered ? { topic: 'search', title: 'مفيش مشتركين بالبحث ده', action: <button type="button" className="btn-soft" onClick={list.clear}>شوف كل المشتركين</button> }
          : { topic: 'students', title: 'لسه مفيش مشتركين', hint: 'ابعت كود للطالب بعد التحويل، أو دوّر عليه فوق وفعّلها له بنفسك.' }}
        rowActions={(s) => [
          { label: 'الغي الاشتراك', icon: XCircle, danger: true, hidden: s.status !== 'ACTIVE', disabled: busy,
            onClick: () => askThen(cancel, s, { title: `تلغي باقة ${s.fullName}؟`, text: 'الكورسات اللي فتحتها الباقة هتتقفل، إلا اللي مشترك فيها بطريقة تانية.', label: 'الغي الاشتراك' }) },
          { label: 'رجّع الاشتراك', icon: RotateCcw, hidden: s.status === 'ACTIVE', disabled: busy,
            onClick: () => askThen(restore, s, { title: `ترجّع باقة ${s.fullName}؟`, text: 'كل مدرسين الباقة وكورساتهم هيتفتحوا للطالب تاني.', label: 'رجّع الاشتراك', tone: 'brand' }) },
        ]} />
    </section>
  )
}
