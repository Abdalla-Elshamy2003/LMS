import { Search } from 'lucide-react'

function Select({ label, value, onChange, all, options }) {
  return (
    <select className="input w-full sm:w-auto sm:max-w-[200px]" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">{all}</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  )
}

/** Search and the three narrowing selects above the course grid. `filters` is `{ query, year, subject, teacherId }`. */
export default function CourseFilters({ filters, onChange, years, subjects, teachers, showTeachers, count, action }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value })
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:max-w-xs">
        <Search size={17} className="pointer-events-none absolute start-3.5 top-3.5 text-ink-400" aria-hidden="true" />
        <input type="search" className="input ps-10" value={filters.query} onChange={(e) => set('query')(e.target.value)} placeholder="ابحث باسم الكورس..." aria-label="ابحث باسم الكورس" />
      </div>
      {years.length > 0 && <Select label="السنة الدراسية" all="كل السنين" value={filters.year} onChange={set('year')} options={years.map((y) => [y, y])} />}
      <Select label="المادة" all="كل المواد" value={filters.subject} onChange={set('subject')} options={subjects.map((s) => [s, s])} />
      {showTeachers && <Select label="المدرس" all="كل المدرسين" value={filters.teacherId} onChange={set('teacherId')} options={teachers.map((t) => [t.id, t.name])} />}
      <p className="text-sm text-ink-500" aria-live="polite">{count} كورس</p>
      {action && <div className="ms-auto">{action}</div>}
    </div>
  )
}
