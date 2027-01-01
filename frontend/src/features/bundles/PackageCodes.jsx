import { useState } from 'react'
import { Copy, Download, KeyRound, MessageCircle, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { downloadCsv } from '../../lib/csv'
import { fmtDate, fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Card, Field, Tag } from '../../components/ui'
import { DataTable, FilterBar, FilterChips, Ltr, Notice, Pagination, PendingButton, useConfirm } from '../_shared'
import { useCopy } from '../reports/invoice/useCopy'
import SellBlocked from './SellBlocked'
import { canSell } from './bundleRules'
import { CODE_STATUS, codeMessage, statusOptions } from './bundles.config'
import { fetchAll, usePackageList } from './usePackageList'

const MAX_AT_ONCE = 100
const LABELS = Object.fromEntries(Object.entries(CODE_STATUS).map(([k, v]) => [k, v.label]))

/** One-time package codes: make some, send each to a student whose transfer arrived, and see who used which. */
export default function PackageCodes({ bundle, onChange, onGo }) {
  const url = `/bundles/${bundle.id}/codes`
  const codes = usePackageList(url)
  const [count, setCount] = useState('5')
  const [made, setMade] = useState(null)
  const [done, setDone] = useState('')
  const [copied, copy] = useCopy()
  const [ask, dialog] = useConfirm()
  const sellable = canSell(bundle)
  const refresh = () => { codes.reload(); onChange() }

  const create = useAction(() => api.post(url, { count: Number(count) }), { onSuccess: (list) => { setMade(list); codes.clear(); refresh() } })
  const revoke = useAction((c) => api.delete(`/bundles/codes/${c.id}`), {
    onSuccess: (_res, c) => { setDone(`اتلغى الكود ${c.code}`); setMade((list) => list?.filter((m) => m.id !== c.id) || null); refresh() },
  })
  const exportAll = useAction(() => fetchAll(url, { q: codes.q.trim(), status: codes.status }), {
    fallback: 'تعذّر تجهيز الملف. جرّب تاني.',
    onSuccess: (rows) => downloadCsv(`${bundle.slug}-codes.csv`, ['الكود', 'الحالة', 'استخدمه', 'اتعمل يوم', 'اتستخدم يوم'],
      rows.map((c) => [c.code, LABELS[c.status] || c.status, c.usedBy, c.createdAt?.slice(0, 10), c.usedAt?.slice(0, 10)])),
  })
  const number = Number(count), wrongCount = !Number.isInteger(number) || number < 1 || number > MAX_AT_ONCE
  const message = (c) => codeMessage(bundle, c.code, window.location.origin)

  const columns = [
    { key: 'code', header: 'الكود', primary: true, cell: (c) => <Ltr className={`font-mono font-semibold ${c.status === 'UNUSED' ? 'text-ink-900' : 'text-ink-600'}`}>{c.code}</Ltr> },
    { key: 'status', header: 'الحالة', cell: (c) => { const s = CODE_STATUS[c.status] || { label: c.status, tone: 'neutral' }; return <Tag tone={s.tone}>{s.label}</Tag> } },
    { key: 'usedBy', header: 'استخدمه', cell: (c) => (c.usedBy ? <><span className="font-semibold text-ink-900">{c.usedBy}</span><span className="block text-xs text-ink-600">{fmtDate(c.usedAt)}</span></> : '—') },
    { key: 'createdAt', header: 'اتعمل يوم', hideOnMobile: true, cell: (c) => fmtDate(c.createdAt) },
    {
      key: 'send', header: 'ابعته للطالب',
      cell: (c) => (c.status === 'UNUSED'
        ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-soft btn-sm" onClick={() => copy(c.code, `c${c.id}`)} aria-label={`انسخ الكود ${c.code}`}><Copy size={14} aria-hidden="true" /><span role="status">{copied === `c${c.id}` ? 'اتنسخ' : 'انسخ الكود'}</span></button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => copy(message(c), `m${c.id}`)} aria-label={`انسخ رسالة جاهزة بالكود ${c.code}`}><MessageCircle size={14} aria-hidden="true" /><span role="status">{copied === `m${c.id}` ? 'اتنسخت' : 'انسخ رسالة'}</span></button>
          </div>
        ) : '—'),
    },
  ]

  return (
    <section className="space-y-4" aria-label="أكواد الباقة">
      {dialog}
      <Card mark ink="brand" className="space-y-4">
        <div>
          <h2 className="section-title">اعمل أكواد جديدة</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-700">كل كود بيفتح الباقة كلها لطالب واحد، مرة واحدة. ابعته بعد ما تتأكد إن التحويل وصل.</p>
        </div>
        <SellBlocked bundle={bundle} needsPrice onGo={onGo} />
        <form noValidate onSubmit={(e) => { e.preventDefault(); setDone(''); if (!wrongCount) create.run() }} className="flex flex-wrap items-start gap-3">
          <Field label="عدد الأكواد" className="w-40" error={wrongCount && count !== '' ? 'من ١ لـ ١٠٠ في المرة' : ''}>
            {(p) => <input {...p} type="number" min="1" max={MAX_AT_ONCE} inputMode="numeric" className="input" value={count} disabled={!sellable} onChange={(e) => setCount(e.target.value)} />}
          </Field>
          <PendingButton pending={create.pending} disabled={!sellable || wrongCount} icon={KeyRound} className="btn-primary mt-7">اعمل الأكواد</PendingButton>
        </form>
        <Notice tone="danger">{create.error}</Notice>
        {made?.length > 0 && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="text-sm font-semibold text-emerald-900">{made.length === 1 ? 'اتعمل كود جديد، وهتلاقيه أول القايمة.' : `اتعمل ${fmtNum(made.length)} ${made.length <= 10 ? 'أكواد جديدة' : 'كود جديد'}، وهتلاقيهم أول القايمة.`}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-soft btn-sm" onClick={() => copy(made.map((c) => c.code).join('\n'), 'made')}><Copy size={14} aria-hidden="true" />{copied === 'made' ? 'اتنسخوا' : 'انسخهم كلهم'}</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setMade(null)}>تمام</button>
            </div>
          </div>
        )}
      </Card>

      <FilterBar search={{ value: codes.q, onChange: codes.setQ, placeholder: 'ابحث بالكود أو اسم الطالب' }}
        actions={codes.data?.total > 0 && <PendingButton type="button" className="btn-ghost btn-sm" pending={exportAll.pending} icon={Download} onClick={() => exportAll.run()}>نزّلهم Excel</PendingButton>}>
        <FilterChips label="حالة الكود" value={codes.status} onChange={codes.setStatus} options={statusOptions(LABELS, codes.counts, fmtNum)} />
      </FilterBar>
      <Notice tone="success">{done}</Notice>
      <Notice tone="danger">{revoke.error || exportAll.error}</Notice>
      <DataTable caption={`أكواد ${bundle.name}`} columns={columns} rows={codes.rows} loading={codes.loading} error={codes.error} onRetry={codes.reload}
        pageSize={null} maxHeight={null} minWidth="min-w-[760px]" footer={codes.paging && <Pagination {...codes.paging} />}
        empty={codes.filtered ? { topic: 'search', title: 'مفيش أكواد بالبحث ده', action: <button type="button" className="btn-soft" onClick={codes.clear}>شوف كل الأكواد</button> }
          : { topic: 'payments', title: 'لسه مفيش أكواد', hint: 'اكتب العدد فوق واعمل أول أكواد للباقة.' }}
        actionsLabel={(c) => `خيارات الكود ${c.code}`}
        rowActions={(c) => [
          { label: 'الغي الكود', icon: XCircle, danger: true, hidden: c.status !== 'UNUSED', disabled: revoke.pending,
            onClick: () => ask({ title: 'تلغي الكود؟', text: `الكود ${c.code} مش هيشتغل مع أي طالب بعد كده.`, label: 'الغي الكود', onConfirm: () => { setDone(''); revoke.run(c) } }) },
        ]} />
    </section>
  )
}
