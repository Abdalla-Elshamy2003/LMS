import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { fmtNum } from '../../lib/format'
import { DataTable, FilterBar, useDebounced } from '../_shared'
import DeleteCourseModal from '../studio/DeleteCourseModal'
import PriceCell from './PriceCell'
import Thumb from './Thumb'
import VisibilityTag from './VisibilityTag'
import { useFlashAction } from './useFlash'

const EMPTY_SEARCH = { title: 'مفيش كورسات مطابقة', hint: 'جرّب بحث تاني' }
// With no search, an empty list means no teacher page has a course yet: courses of head office's own school live in «الكورسات».
const EMPTY_NONE = { title: 'لسه مفيش كورسات في صفحات المدرسين', hint: 'أول ما مدرس يضيف كورس لصفحته هيظهر هنا بسعره. كورسات المدرسة نفسها في صفحة «الكورسات».' }
const groupByTeacher = (rows) => Object.entries((rows || []).reduce((m, c) => { (m[c.teacher] ||= []).push(c); return m }, {}))

/** Every course on the platform, grouped by teacher, with its price edited in place. */
export default function CoursesTab({ say, fail }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const query = useDebounced(q)
  const courses = useResource('/admin/courses', { params: { q: query || undefined } })
  const [prices, setPrices] = useState({})
  const [removing, setRemoving] = useState(null)
  const rows = courses.data
  const groups = useMemo(() => groupByTeacher(rows), [rows])
  // A new search starts from the saved prices again.
  useEffect(() => { setPrices({}) }, [query])

  const update = useFlashAction((c, body) => api.put(`/admin/courses/${c.id}`, body), {
    fail, fallback: 'تعذّر تحديث الكورس',
    onSuccess: (data, c, body, msg) => {
      courses.setData((rs) => rs.map((r) => (r.id === c.id ? data : r)))
      // Hiding a course must not drop a price being typed in its row.
      if (body.price !== undefined) setPrices((p) => ({ ...p, [c.id]: undefined }))
      say(msg)
    },
  })

  const columns = [
    { key: 'title', header: 'الكورس', primary: true, sortable: true, cell: (c) => <div className="flex items-center gap-3"><Thumb src={c.coverUrl} shape="wide" /><span className="font-semibold text-ink-900">{c.title}</span></div> },
    { key: 'year', header: 'السنة', cell: (c) => <span className="text-xs text-ink-600">{c.year || '—'}</span> },
    { key: 'students', header: 'الطلاب', sortable: true, cell: (c) => <span className="tabular font-semibold text-ink-900">{fmtNum(c.students)}</span> },
    {
      key: 'price', header: 'السعر (ج.م)',
      cell: (c) => (
        <PriceCell course={c} draft={prices[c.id]} pending={update.pending}
          onChange={(value) => setPrices((p) => ({ ...p, [c.id]: value }))}
          onSave={(price) => update.run(c, { price }, `اتحدّث سعر ${c.title}`)} />
      ),
    },
    { key: 'status', header: 'الظهور', cell: (c) => <VisibilityTag visible={c.status === 'ACTIVE'} /> },
  ]

  const rowActions = (c) => {
    const visible = c.status === 'ACTIVE'
    return [
      { label: 'تعديل', icon: Pencil, onClick: () => navigate(`/app/control/teachers/${c.academyId}`) },
      { label: visible ? 'إخفاء من الموقع' : 'إظهار في الموقع', icon: visible ? EyeOff : Eye, disabled: update.pending,
        onClick: () => update.run(c, { status: visible ? 'HIDDEN' : 'ACTIVE' }, visible ? `اتخفى ${c.title} من الموقع` : `${c.title} بقى ظاهر في الموقع`) },
      { label: 'حذف', icon: Trash2, danger: true, onClick: () => setRemoving(c) },
    ]
  }

  return (
    <div className="space-y-5">
      <FilterBar search={{ value: q, onChange: setQ, label: 'بحث في الكورسات', placeholder: 'ابحث باسم الكورس أو المدرس...' }}
        count={rows ? `${fmtNum(rows.length)} كورس` : null} active={!!q} onClear={() => setQ('')} />

      {groups.length === 0 ? (
        <DataTable caption="الكورسات" columns={columns} rows={rows} loading={courses.loading} error={courses.error}
          onRetry={courses.reload} empty={q ? EMPTY_SEARCH : EMPTY_NONE} topic={q ? 'search' : 'courses'} rowActions={rowActions} />
      ) : groups.map(([teacher, list]) => (
        <section key={teacher} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title">{teacher} <span className="tabular font-sans text-sm font-normal text-ink-500">· {fmtNum(list.length)} كورس</span></h2>
            <Link to={`/app/control/teachers/${list[0].academyId}`} className="btn-ghost"><Pencil size={14} aria-hidden="true" />تعديل المدرس وكورساته</Link>
          </div>
          <DataTable caption={`كورسات ${teacher}`} columns={columns} rows={list} rowActions={rowActions} topic="courses" maxHeight={null} />
        </section>
      ))}

      {rows?.length > 0 && <p className="max-w-3xl text-xs leading-6 text-ink-500">الكورس المخفي بيختفي من صفحات المدرسين والباقات، والطلاب المشتركين فيه بيفضلوا شايفينه. الكورس المحذوف بيختفي من كل حتة، حتى من الطلاب المشتركين.</p>}

      <DeleteCourseModal open={!!removing} course={removing} onClose={() => setRemoving(null)} fail={fail}
        onDeleted={() => { const c = removing; setRemoving(null); courses.setData((rs) => rs.filter((r) => r.id !== c.id)); say(`اتحذف كورس ${c.title}`) }} />
    </div>
  )
}
