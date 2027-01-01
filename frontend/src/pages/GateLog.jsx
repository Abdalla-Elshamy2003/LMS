import { useState } from 'react'
import { useResource } from '../hooks/useResource'
import { Field, StatTile } from '../components/ui'
import { fmtNum } from '../lib/format'
import { cairoDate } from '../lib/cairo'
import { DataTable, FilterBar, Pagination, useDebounced } from '../features/_shared'
import { GATE_COLUMNS } from '../features/ops/gateColumns'
import PageHero from '../components/shell/PageHero'

const PAGE_SIZE = 25

/** Staff view of the day's gate scans, plus who is currently inside. Searched and paged on the server. */
export default function GateLog() {
  const [date, setDate] = useState(() => cairoDate())
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const term = useDebounced(q, 300)
  const log = useResource('/gate/log', { params: { date, q: term || undefined, page, size: PAGE_SIZE } })
  const data = log.data
  const search = (text) => { setQ(text); setPage(0) }
  const pickDate = (e) => { setDate(e.target.value || cairoDate()); setPage(0) }

  return (
    <div className="space-y-4">
      <PageHero title="سجل الدخول والخروج" description="امسح كود الطالب من كاميرا الموبايل عشان تسجّل دخوله أو خروجه." />

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatTile label="إجمالي الحركات" value={data?.total ?? '—'} />
        <StatTile label="دخول" value={data?.entries ?? '—'} />
        <StatTile label="موجودون الآن" value={data?.inside ?? '—'} />
      </div>

      <FilterBar search={{ value: q, onChange: search, placeholder: 'ابحث باسم الطالب أو الكود', label: 'بحث في سجل البوابة' }}
        count={data ? `${fmtNum(data.rows.totalElements)} حركة` : null} active={Boolean(q)} onClear={() => search('')}>
        <Field label="اليوم">
          {(p) => <input {...p} type="date" className="input w-auto min-w-[170px]" value={date} onChange={pickDate} />}
        </Field>
      </FilterBar>

      <DataTable caption="حركات الدخول والخروج" columns={GATE_COLUMNS} rows={data?.rows.content} loading={log.loading} pageSize={null}
        error={log.error} onRetry={log.reload} topic={q ? 'search' : 'attendance'}
        empty={q
          ? { title: 'لا توجد حركات بهذا الاسم أو الكود', hint: 'جرّب كلمة بحث أخرى.', action: <button type="button" className="btn-soft" onClick={() => search('')}>مسح البحث</button> }
          : { title: 'لا توجد حركات في هذا اليوم', hint: 'الحركات بتظهر هنا فور مسح كود الطالب.' }} />
      {data?.rows.totalPages > 1 && <Pagination page={page} totalPages={data.rows.totalPages} onChange={setPage} summary={`${fmtNum(data.rows.totalElements)} حركة`} />}
    </div>
  )
}
