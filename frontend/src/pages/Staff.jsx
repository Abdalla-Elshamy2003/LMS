import { useMemo, useState } from 'react'
import { BookOpen, ExternalLink, LayoutDashboard, Pencil, Plus } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { fmtNum } from '../lib/format'
import { DataTable, FilterBar, FilterSelect, Notice } from '../features/_shared'
import { subjectsOf, teacherColumns } from '../features/staff/teacherColumns'
import TeacherDetail from '../features/staff/TeacherDetail'
import NewTeacherForm from '../features/staff/NewTeacherForm'
import EditTeacherForm from '../features/staff/EditTeacherForm'
import { enterWorkspace } from '../features/studio/workspace'
import PageHero from '../components/shell/PageHero'

// Switches the whole app into that teacher's academy workspace.
const openWorkspace = (t) => enterWorkspace({ academyId: t.academyId, name: t.academyName, slug: t.academySlug })
const openPublicPage = (t) => window.open(`/t/${t.academySlug}`, '_blank', 'noopener,noreferrer')

export default function Staff() {
  const teachers = useResource('/users/teachers')
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [active, setActive] = useState(null)
  const [editing, setEditing] = useState(null)
  const [saved, setSaved] = useState('')

  const all = teachers.data || []
  const subjectOptions = useMemo(
    () => [{ value: '', label: 'كل المواد' }, ...[...new Set(all.flatMap(subjectsOf))].map((s) => ({ value: s, label: s }))],
    [all],
  )
  const filtered = all.filter((t) =>
    (!q || t.fullName.includes(q) || (t.subjects || '').includes(q)) && (!subject || (t.subjects || '').includes(subject)))
  const columns = useMemo(() => teacherColumns(setActive), [])
  const isFiltered = Boolean(q || subject)
  const clear = () => { setQ(''); setSubject('') }
  const addButton = <button type="button" onClick={() => openForm(() => setShowNew(true))} className="btn-primary"><Plus size={18} aria-hidden="true" />إضافة مدرس</button>

  const openForm = (open) => { setSaved(''); open() }
  const done = (message) => { setShowNew(false); setEditing(null); setSaved(message); teachers.reload() }
  const rowActions = (t) => [
    { label: 'تعديل البيانات', icon: Pencil, onClick: () => openForm(() => setEditing(t)) },
    { label: 'تفاصيل الجروبات', icon: BookOpen, onClick: () => setActive(t) },
    { label: 'ادخل مساحته', icon: LayoutDashboard, onClick: () => openWorkspace(t), hidden: !t.academyId },
    { label: 'صفحته العامة', icon: ExternalLink, onClick: () => openPublicPage(t), hidden: !t.academyId },
  ]

  return (
    <div className="space-y-4">
      <PageHero actions={addButton} />
      <Notice tone="success">{saved}</Notice>
      <FilterBar search={{ value: q, onChange: setQ, placeholder: 'ابحث عن مدرس أو مادة', label: 'بحث في المدرسين' }}
        count={teachers.data ? `${fmtNum(filtered.length)} مدرس` : null} active={isFiltered} onClear={clear}>
        <FilterSelect label="المادة" value={subject} onChange={setSubject} options={subjectOptions} />
      </FilterBar>

      <DataTable caption="قائمة المدرسين" columns={columns} rows={filtered} loading={teachers.loading}
        error={teachers.error} onRetry={teachers.reload} rowActions={rowActions} topic={isFiltered ? 'search' : 'students'}
        empty={isFiltered
          ? { title: 'لا يوجد مدرسون بهذه المواصفات', hint: 'جرّب كلمة بحث أخرى أو امسح الفلاتر.', action: <button type="button" className="btn-soft" onClick={clear}>مسح الفلاتر</button> }
          : { title: 'لا يوجد مدرسون بعد', hint: 'أضف أول مدرس ليظهر هنا مع موادّه وجروباته.', action: addButton }} />

      {showNew && <NewTeacherForm onClose={() => setShowNew(false)} onSaved={(t) => done(`اتضاف ${t.fullName}، ويقدر يدخل بالبريد وكلمة المرور`)} />}
      {editing && <EditTeacherForm teacher={editing} onClose={() => setEditing(null)} onSaved={(t) => done(`اتحفظت بيانات ${t.fullName}`)} />}
      {active && <TeacherDetail teacher={active} onClose={() => setActive(null)} />}
    </div>
  )
}
