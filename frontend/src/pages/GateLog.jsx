import { useMemo, useState } from 'react'
import { useResource } from '../hooks/useResource'
import { Field, StatTile } from '../components/ui'
import { fmtNum } from '../lib/format'
import { DataTable, FilterBar } from '../features/_shared'
import { GATE_COLUMNS, gateSummary } from '../features/ops/gateColumns'
import PageHero from '../components/shell/PageHero'

const today = () => new Date().toISOString().slice(0, 10)

/** Staff view of the day's gate scans, plus who is currently inside. */
export default function GateLog() {
  const [date, setDate] = useState(today)
  const [q, setQ] = useState('')
  const log = useResource('/gate/log', { params: { date } })
  const rows = log.data || []
  const summary = useMemo(() => gateSummary(rows), [rows])
  const filtered = rows.filter((r) => !q || r.fullName.includes(q) || (r.code || '').includes(q))

  return (
    <div className="space-y-4">
      <PageHero title="سجل الدخول والخروج" description="امسح كود الطالب من كاميرا الموبايل عشان تسجّل دخوله أو خروجه." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="إجمالي الحركات" value={summary.total} />
        <StatTile label="دخول" value={summary.entries} />
        <StatTile label="موجودون الآن" value={summary.inside} />
      </div>

      <FilterBar search={{ value: q, onChange: setQ, placeholder: 'ابحث باسم الطالب أو الكود', label: 'بحث في سجل البوابة' }}
        count={log.data ? `${fmtNum(filtered.length)} حركة` : null} active={Boolean(q)} onClear={() => setQ('')}>
        <Field label="اليوم">
          {(p) => <input {...p} type="date" className="input w-auto min-w-[170px]" value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
      </FilterBar>

      <DataTable caption="حركات الدخول والخروج" columns={GATE_COLUMNS} rows={filtered} loading={log.loading}
        error={log.error} onRetry={log.reload} topic={q ? 'search' : 'attendance'}
        empty={q
          ? { title: 'لا توجد حركات بهذا الاسم أو الكود', hint: 'جرّب كلمة بحث أخرى.', action: <button type="button" className="btn-soft" onClick={() => setQ('')}>مسح البحث</button> }
          : { title: 'لا توجد حركات في هذا اليوم', hint: 'الحركات بتظهر هنا فور مسح كود الطالب.' }} />
    </div>
  )
}
