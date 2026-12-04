import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { fmtNum } from '../lib/format'
import { DataTable, FilterBar, FilterChips, Pagination, useDebounced } from '../features/_shared'
import { ACADEMIC_FILTERS, STUDENT_COLUMNS } from '../features/students/studentColumns'
import NewStudentForm from '../features/students/NewStudentForm'
import PageHero from '../components/shell/PageHero'

const PAGE_SIZE = 12

export default function Students() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [showNew, setShowNew] = useState(false)
  const term = useDebounced(q, 350)
  const students = useResource('/students', { params: { q: term, academicStatus: status, page, size: PAGE_SIZE } })
  const data = students.data
  const filtered = Boolean(q || status)

  // Any change to what is being asked for starts again from the first page.
  const search = (text) => { setQ(text); setPage(0) }
  const pickStatus = (value) => { setStatus(value); setPage(0) }
  const clear = () => { setQ(''); setStatus(''); setPage(0) }
  const addButton = <button type="button" onClick={() => setShowNew(true)} className="btn-primary"><Plus size={18} aria-hidden="true" />طالب جديد</button>

  return (
    <div className="space-y-4">
      <PageHero actions={addButton} />
      <FilterBar search={{ value: q, onChange: search, placeholder: 'ابحث بالاسم أو الكود أو الهاتف', label: 'بحث في الطلاب' }}
        active={filtered} onClear={clear}>
        <FilterChips label="المستوى الدراسي" value={status} onChange={pickStatus} options={ACADEMIC_FILTERS} />
      </FilterBar>

      <DataTable caption="قائمة الطلاب" columns={STUDENT_COLUMNS} rows={data?.content} loading={students.loading}
        error={students.error} onRetry={students.reload} skeletonRows={PAGE_SIZE} topic={filtered ? 'search' : 'students'}
        empty={filtered
          ? { title: 'لا يوجد طلاب بهذه المواصفات', hint: 'جرّب كلمة بحث أخرى أو امسح الفلاتر.', action: <button type="button" className="btn-soft" onClick={clear}>مسح الفلاتر</button> }
          : { title: 'لا يوجد طلاب بعد', hint: 'أضف أول طالب ليظهر هنا مع معدله وحضوره وواجباته.', action: addButton }} />

      {data && data.totalElements > 0 && (
        <Pagination page={page} totalPages={data.totalPages} onChange={setPage} summary={`إجمالي ${fmtNum(data.totalElements)} طالب`} />
      )}

      <NewStudentForm open={showNew} onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); students.reload() }} />
    </div>
  )
}
