import { useState } from 'react'
import { Copy, Plus, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Field, Tag } from '../../components/ui'
import { DataTable, Ltr, Notice, PendingButton, useConfirm } from '../_shared'
import { CODE_STATUS } from './bundles.config'

const EMPTY = { title: 'لسه مفيش أكواد', hint: 'اعمل أكواد وابعت كل كود لطالب بعد ما تتأكد من تحويله.' }

const COLUMNS = [
  { key: 'code', header: 'الكود', primary: true, cell: (c) => <Ltr className="font-mono font-semibold text-ink-900">{c.code}</Ltr> },
  {
    key: 'status', header: 'الحالة', sortable: true,
    cell: (c) => { const s = CODE_STATUS[c.status] || { label: c.status, tone: 'neutral' }; return <Tag tone={s.tone}>{s.label}</Tag> },
  },
  { key: 'usedBy', header: 'استخدمه', cell: (c) => c.usedBy || '—' },
]

/** One-time package codes: each opens the whole package for one student, sent after the transfer is confirmed. */
export default function PackageCodes({ bundle, onChange }) {
  const codes = useResource(`/bundles/${bundle.id}/codes`)
  const [count, setCount] = useState(5)
  const [done, setDone] = useState('')
  const act = useAction((request) => request(), {
    onSuccess: (_res, _request, message) => { codes.reload(); onChange?.(); setDone(message) },
  })
  const run = (request, message) => { setDone(''); act.run(request, message) }
  const copy = (code) => navigator.clipboard?.writeText(code).then(() => setDone(`اتنسخ الكود ${code}`))
  const unused = (codes.data || []).filter((c) => c.status === 'UNUSED').length

  const [ask, dialog] = useConfirm()

  const create = (e) => {
    e.preventDefault()
    run(() => api.post(`/bundles/${bundle.id}/codes`, { count: Number(count) || 1 }), 'اتعملت الأكواد')
  }

  return (
    <section className="space-y-4">
      {dialog}
      <div>
        <h2 className="section-title">أكواد الباقة <span className="text-sm font-semibold text-ink-600">· {fmtNum(unused)} متاح</span></h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-600">كل كود بيفتح الباقة كلها لطالب واحد مرة واحدة. ابعته للطالب بعد ما تتأكد من التحويل.</p>
      </div>
      <form onSubmit={create} className="flex flex-wrap items-end gap-3">
        <Field label="عدد الأكواد" className="w-28">
          {(p) => <input {...p} type="number" min="1" max="100" className="input" value={count} onChange={(e) => setCount(e.target.value)} />}
        </Field>
        <PendingButton pending={act.pending} disabled={!bundle.price} icon={Plus} >أكواد جديدة</PendingButton>
      </form>
      <Notice tone="warning">{!bundle.price && 'حط سعر الباقة الأول عشان تقدر تعمل أكواد.'}</Notice>
      <Notice tone="success">{done}</Notice>
      <Notice tone="danger">{act.error}</Notice>
      <DataTable caption={`أكواد باقة ${bundle.name}`} columns={COLUMNS} rows={codes.data}
        loading={codes.loading} error={codes.error} onRetry={codes.reload} empty={EMPTY} topic="payments" maxHeight="max-h-80" dense
        actionsLabel={(c) => `خيارات الكود ${c.code}`}
        rowActions={(c) => [
          { label: 'نسخ الكود', icon: Copy, onClick: () => copy(c.code) },
          { label: 'إلغاء الكود', icon: XCircle, danger: true, hidden: c.status !== 'UNUSED',
            onClick: () => ask({ title: 'تلغي الكود؟', text: `الكود ${c.code} مش هيشتغل مع أي طالب بعد كده.`, label: 'الغي الكود', onConfirm: () => run(() => api.delete(`/bundles/codes/${c.id}`), 'اتلغى الكود') }) },
        ]} />
    </section>
  )
}
