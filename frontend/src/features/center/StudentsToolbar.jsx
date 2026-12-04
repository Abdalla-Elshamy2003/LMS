import { useMemo } from 'react'
import { Search, UserPlus } from 'lucide-react'

/** Search and the teacher / group filters above the students list. The filters live in the URL, so a link can open a group. */
export default function StudentsToolbar({ q, onSearch, groups, teacherId, groupId, onFilter, onAdd, canAdd }) {
  const teachers = useMemo(() => {
    const map = new Map()
    groups.forEach((g) => map.set(g.teacherId, g.teacherName))
    return [...map.entries()]
  }, [groups])
  const ownGroups = groups.filter((g) => !teacherId || String(g.teacherId) === teacherId)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-0 flex-1 basis-56">
        <Search size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
        <input type="search" className="input ps-11" placeholder="ابحث بالاسم أو الكود أو الموبايل" value={q} onChange={(e) => onSearch(e.target.value)} aria-label="بحث في الطلاب" />
      </div>
      <select className="input w-auto min-w-0 max-w-full flex-1 basis-40 sm:flex-none" value={teacherId} onChange={(e) => onFilter('teacher', e.target.value)} aria-label="المدرس">
        <option value="">كل المدرسين</option>
        {teachers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <select className="input w-auto min-w-0 max-w-full flex-1 basis-40 sm:flex-none" value={groupId} onChange={(e) => onFilter('group', e.target.value)} aria-label="المجموعة">
        <option value="">كل المجموعات</option>
        {ownGroups.map((g) => <option key={g.id} value={g.id}>{g.teacherName} — {g.daysLabel} {g.timeLabel}</option>)}
      </select>
      <button type="button" className="btn-primary w-full sm:w-auto" onClick={onAdd} disabled={!canAdd}><UserPlus size={18} aria-hidden="true" /> إضافة طلاب</button>
    </div>
  )
}
