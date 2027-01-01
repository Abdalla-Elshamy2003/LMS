import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import PageHero from '../../components/shell/PageHero'
import { useResource } from '../../hooks/useResource'
import { Resource, SkeletonList } from '../../components/ui'
import AddStudentsModal from './AddStudentsModal'
import { useCenterGroups, useCenterProfile } from './centerData'
import { ActionNotice, Notice } from './centerUi'
import EditStudentModal from './EditStudentModal'
import StudentCardModal from './StudentCardModal'
import StudentHistoryModal from './StudentHistoryModal'
import StudentsList from './StudentsList'
import StudentsToolbar from './StudentsToolbar'
import { useConfirm } from '../_shared/useConfirm'
import { useDeskAction } from './useDeskAction'
import { num } from './centerUtils'

const matches = (s, needle) => !needle || s.name.toLowerCase().includes(needle) || s.code === needle || s.phone?.includes(needle) || s.parentPhone?.includes(needle)

/** Every student of the center, by teacher and group: add many at once, print their cards, see their attendance. */
export default function CenterStudents() {
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const students = useResource('/center/students')
  const groupsResource = useCenterGroups()
  const center = useCenterProfile()
  const groups = groupsResource.data || []
  const centerName = center.data?.name || ''
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [adding, setAdding] = useState(params.get('add') === '1')
  const [cardOf, setCardOf] = useState(null), [historyOf, setHistoryOf] = useState(null), [editing, setEditing] = useState(null)
  const desk = useDeskAction(students.reload)
  const [ask, dialog] = useConfirm()
  const groupId = params.get('group') || ''
  const teacherId = params.get('teacher') || ''

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (students.data || []).filter((s) => (!groupId || String(s.groupId) === groupId) && (!teacherId || String(s.teacherId) === teacherId) && matches(s, needle))
  }, [students.data, q, groupId, teacherId])

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    if (key === 'teacher') next.delete('group')
    next.delete('add')
    setParams(next, { replace: true })
  }
  const toggle = useCallback((id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n }), [])
  const allShownSelected = shown.length > 0 && shown.every((s) => selected.has(s.id))
  const selectAll = () => setSelected(allShownSelected ? new Set() : new Set(shown.map((s) => s.id)))

  const actions = {
    card: setCardOf,
    history: setHistoryOf,
    edit: setEditing,
    setActive: (s) => desk.run({
      call: () => api.put(`/center/students/${s.id}`, { active: !s.active }), ok: s.active ? `اتوقف ${s.name}` : `اتفعّل ${s.name}`, fail: 'تعذّر الحفظ',
    }),
    newCard: (s) => ask({ title: `كارت جديد لـ ${s.name}؟`, text: 'الكارت القديم هيبطل يشتغل.', label: 'اعمل كارت جديد', tone: 'warning', onConfirm: () => desk.run({
      call: () => api.post(`/center/students/${s.id}/new-card`), ok: (data) => { setCardOf(data); return 'اتعمل كارت جديد — اطبعه' }, fail: 'تعذّر عمل كارت جديد',
    }) }),
    remove: (s) => ask({ title: `تمسح ${s.name}؟`, text: 'الكارت بتاعه هيبطل يشتغل.', label: 'امسح الطالب',
      onConfirm: () => desk.run({ call: () => api.delete(`/center/students/${s.id}`), ok: `اتمسح ${s.name}`, fail: 'تعذّر المسح' }) }),
  }
  const added = async (rows) => {
    setAdding(false); await students.reload()
    desk.say(`اتضاف ${num(rows.length)} طالب — كل واحد ليه كود وQR`)
    setSelected(new Set(rows.map((r) => r.id)))
  }
  const edited = async () => { setEditing(null); await students.reload(); desk.say('اتحفظت بيانات الطالب') }

  return (
    <div className="space-y-5">
      {dialog}
      <PageHero actions={(
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setAdding(true)} disabled={groups.length === 0}>
          <UserPlus size={18} aria-hidden="true" /> إضافة طلاب
        </button>
      )} />
      <StudentsToolbar q={q} onSearch={setQ} groups={groups} teacherId={teacherId} groupId={groupId} onFilter={setFilter} />

      {!groupsResource.loading && !groupsResource.error && groups.length === 0 && (
        <Notice tone="warning">لازم تعمل مدرس ومجموعة الأول. <Link to="/app/center/teachers" className="underline">روح للمدرسين والمجموعات</Link></Notice>
      )}
      <ActionNotice notice={desk.notice} />

      <Resource resource={students} skeleton={<SkeletonList rows={6} />}>
        {() => (
          <StudentsList students={shown} selected={selected} onToggle={toggle} allSelected={allShownSelected} onSelectAll={selectAll}
            onPrint={() => nav(`/app/center/cards?ids=${[...selected].join(',')}`)} actions={actions}
            emptyHint={groups.length ? 'اضغط «إضافة طلاب» واكتب الأسماء' : undefined} />
        )}
      </Resource>

      {adding && <AddStudentsModal groups={groups.filter((g) => g.active)} initialGroup={groupId} onClose={() => setAdding(false)} onAdded={added} />}
      {cardOf && <StudentCardModal student={cardOf} centerName={centerName} onClose={() => setCardOf(null)} />}
      {historyOf && <StudentHistoryModal student={historyOf} centerName={centerName} onClose={() => setHistoryOf(null)} />}
      {editing && <EditStudentModal student={editing} groups={groups} onClose={() => setEditing(null)} onSaved={edited} />}
    </div>
  )
}
