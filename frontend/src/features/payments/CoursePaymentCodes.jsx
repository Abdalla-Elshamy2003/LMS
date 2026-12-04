import { useEffect, useState } from 'react'
import { Ban, CheckCircle2, Clock, Copy, Plus } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { EmptyState, Field, Tag } from '../../components/ui'
import { DataTable, Ltr, Notice, PendingButton } from '../_shared'

const STATUS = {
  UNUSED: { label: 'متاح', tone: 'brand', icon: Clock },
  USED: { label: 'مستخدم', tone: 'success', icon: CheckCircle2 },
  REVOKED: { label: 'ملغي', tone: 'neutral', icon: Ban },
}
const UNKNOWN_STATUS = { label: '—', tone: 'neutral' }

const COLUMNS = [
  { key: 'code', header: 'الكود', primary: true, cell: (c) => <Ltr className="font-mono font-semibold text-ink-900">{c.code}</Ltr> },
  {
    key: 'status', header: 'الحالة', sortable: true,
    cell: (c) => { const s = STATUS[c.status] || UNKNOWN_STATUS; return <Tag tone={s.tone} icon={s.icon}>{s.label}</Tag> },
  },
  { key: 'usedByStudentName', header: 'استخدمه', cell: (c) => c.usedByStudentName || '—' },
]

const copyText = (text) => navigator.clipboard?.writeText(text)

/** Per-course manual-payment codes: generate a batch, copy them out to send to students, track use. */
export default function CoursePaymentCodes({ courses }) {
  const [courseId, setCourseId] = useState('')
  const [count, setCount] = useState(1)
  const [done, setDone] = useState('')
  const [copiedAll, setCopiedAll] = useState(false)

  useEffect(() => { if (!courseId && courses?.length) setCourseId(String(courses[0].id)) }, [courses, courseId])
  const codes = useResource(courseId ? `/courses/${courseId}/access-codes` : null)

  const generate = useAction((n) => api.post(`/courses/${courseId}/access-codes`, { count: n }), {
    onSuccess: (_res, n) => { codes.reload(); setDone(`تم توليد ${fmtNum(n)} كود جديد`) },
  })
  const revoke = useAction((id) => api.delete(`/courses/access-codes/${id}`), { onSuccess: codes.reload })

  if (!courses?.length) {
    return (
      <div className="card">
        <EmptyState topic="courses" title="أضف كورساً أولاً"
          hint="أضف كورساً من تاب «حسابات الطلاب والكورسات» عشان تقدر تولّد له أكواد دفع." />
      </div>
    )
  }

  const unused = (codes.data || []).filter((c) => c.status === 'UNUSED')
  const submit = (e) => { e.preventDefault(); setDone(''); generate.run(Number(count) || 1) }
  const copyUnused = () => copyText(unused.map((c) => c.code).join('\n'))
    ?.then(() => { setCopiedAll(true); setTimeout(() => setCopiedAll(false), 1500) })

  return (
    <section className="space-y-4">
      <div>
        <h2 className="section-title">أكواد الاشتراك</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-600">
          وَلِّد كوداً بعد ما تستلم تحويل الطالب، وابعته له. بيكتبه في صفحة الدفع فيتفتحله الكورس فوراً. كل كود يُستخدم مرة واحدة فقط.
        </p>
      </div>

      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Field label="الكورس" className="min-w-[220px] flex-1 sm:max-w-xs">
          {(p) => (
            <select {...p} className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          )}
        </Field>
        <Field label="العدد" className="w-24">
          {(p) => <input {...p} type="number" min="1" max="100" className="input" value={count} onChange={(e) => setCount(e.target.value)} />}
        </Field>
        <PendingButton pending={generate.pending} disabled={!courseId} icon={Plus}>توليد أكواد</PendingButton>
        {unused.length > 0 && (
          <button type="button" onClick={copyUnused} className="btn-soft">
            <Copy size={16} aria-hidden="true" />
            <span role="status">{copiedAll ? 'تم النسخ' : `نسخ ${fmtNum(unused.length)} كود متاح`}</span>
          </button>
        )}
      </form>

      <Notice tone="success">{done}</Notice>
      <Notice tone="danger">{generate.error || revoke.error}</Notice>

      <DataTable
        caption="أكواد الاشتراك للكورس المختار" columns={COLUMNS} rows={codes.data}
        loading={codes.loading} error={codes.error} onRetry={codes.reload} maxHeight="max-h-80" dense topic="payments"
        empty={{ title: 'لا توجد أكواد لهذا الكورس بعد', hint: 'حدّد العدد واضغط «توليد أكواد».' }}
        actionsLabel={(c) => `خيارات الكود ${c.code}`}
        rowActions={(c) => (c.status === 'UNUSED' ? [
          { label: 'نسخ الكود', icon: Copy, onClick: () => copyText(c.code) },
          { label: 'إلغاء الكود', icon: Ban, danger: true, onClick: () => revoke.run(c.id) },
        ] : [])}
      />
    </section>
  )
}
