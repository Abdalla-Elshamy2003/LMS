import { useState } from 'react'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import ActionMenu from '../../../components/ActionMenu'
import { EmptyState, Modal, Resource, SkeletonList, Tag } from '../../../components/ui'
import { ConfirmDialog, CourseSelect, DataTable, FilterBar, Notice } from '../../_shared'
import { fmtNum } from '../../../lib/format'
import GroupForm from './GroupForm'

/** The course's students, each with the group they attend. */
function GroupStudents({ courseId, groups, onMoved }) {
  const students = useResource(`/enrollments/course/${courseId}`, { initial: [] })
  const [q, setQ] = useState('')
  const move = useAction((row, groupId) => api.put(`/enrollments/${row.enrollmentId}/group`, { groupId: groupId ? Number(groupId) : null }), {
    onSuccess: () => { students.reload(); onMoved() },
  })
  const text = q.trim().toLowerCase()
  const rows = (students.data || []).filter((s) => !text || s.studentName.toLowerCase().includes(text) || (s.code || '').toLowerCase().includes(text))
  const columns = [
    { key: 'studentName', header: 'الطالب', primary: true, sortable: true, cell: (s) => <span className="font-semibold text-ink-900">{s.studentName}</span> },
    {
      key: 'groupId', header: 'المجموعة', primary: true, cell: (s) => (
        <select className="input w-full min-w-[160px]" aria-label={`مجموعة ${s.studentName}`} value={s.groupId || ''} disabled={move.pending} onChange={(e) => move.run(s, e.target.value)}>
          <option value="">من غير مجموعة</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      ),
    },
  ]
  return (
    <section className="space-y-3">
      <h3 className="section-title">طلاب الكورس</h3>
      <Notice tone="danger">{move.error}</Notice>
      <FilterBar search={{ value: q, onChange: setQ, label: 'ابحث عن طالب', placeholder: 'ابحث بالاسم أو الكود' }} count={`${fmtNum(rows.length)} طالب`} />
      <DataTable caption="طلاب الكورس ومجموعاتهم" columns={columns} rows={rows} rowKey={(s) => s.enrollmentId} loading={students.loading && !students.data?.length}
        error={students.error} onRetry={students.reload} topic={q ? 'search' : 'students'} dense maxHeight={null}
        empty={{ title: q ? 'مفيش طالب بالاسم ده' : 'لسه مفيش طلاب في الكورس' }} />
    </section>
  )
}

/** Groups of one course: add, edit, delete, and put each student in a group. */
export default function GroupsModal({ courses, onClose }) {
  const [courseId, setCourseId] = useState(courses?.length === 1 ? String(courses[0].id) : '')
  const [form, setForm] = useState(null) // {} adds, a group edits
  const [removing, setRemoving] = useState(null)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const rooms = useResource('/org/rooms', { initial: [] })
  const groups = useResource(courseId ? `/enrollments/course/${courseId}/groups` : null)
  const done = (text) => { setForm(null); setRemoving(null); setMessage(text); groups.reload() }
  const remove = useAction((g) => api.delete(`/enrollments/groups/${g.id}`), { onSuccess: () => done('المجموعة اتمسحت') })
  const open = (g) => { setMessage(''); setProblem(''); setForm(g) }
  const askRemove = (g) => {
    setMessage(''); remove.clearError()
    setProblem(g.students ? `مجموعة «${g.name}» فيها ${fmtNum(g.students)} طالب. انقلهم لمجموعة تانية الأول، وبعدين امسحها.` : '')
    if (!g.students) setRemoving(g)
  }

  return (
    <Modal open onClose={onClose} title="مجموعات الكورس" icon={Users} tone="brand" size="lg"
      footer={<button type="button" onClick={onClose} className="btn-ghost">قفل</button>}>
      <div className="space-y-5">
        <CourseSelect courses={courses} value={courseId} allLabel="اختار الكورس" onChange={(id) => { setCourseId(id); setForm(null); setMessage(''); setProblem('') }} />
        <Notice tone="success">{message}</Notice>
        <Notice tone="danger">{problem}</Notice>
        {!courseId && <EmptyState compact topic="courses" title="اختار كورس عشان تشوف مجموعاته" />}
        {courseId && (
          <Resource resource={groups} skeleton={<SkeletonList rows={2} className="h-14" />}>
            {(list) => (
              <div className="space-y-5">
                {list.length === 0 && !form && <EmptyState compact topic="students" title="لسه مفيش مجموعات للكورس ده" hint="قسّم الطلاب على مجموعات لو بيحضروا في مواعيد مختلفة." />}
                {list.length > 0 && (
                  <ul className="divide-y divide-ink-100">
                    {list.map((g) => (
                      <li key={g.id} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink-900">{g.name}</p>
                          {g.scheduleText && <p className="text-xs text-ink-600">{g.scheduleText}</p>}
                        </div>
                        <Tag tone={g.capacity && g.students >= g.capacity ? 'warning' : 'neutral'}>{fmtNum(g.students)}{g.capacity ? ` من ${fmtNum(g.capacity)}` : ''} طالب</Tag>
                        <ActionMenu label={`خيارات ${g.name}`} items={[
                          { label: 'تعديل', icon: Pencil, onClick: () => open(g) },
                          { label: 'مسح', icon: Trash2, danger: true, onClick: () => askRemove(g) },
                        ]} />
                      </li>
                    ))}
                  </ul>
                )}
                {form
                  ? <GroupForm key={form.id || 'new'} courseId={courseId} group={form.id ? form : null} rooms={rooms.data} onCancel={() => setForm(null)}
                      onSaved={() => done(form.id ? 'التعديل اتحفظ' : 'المجموعة اتضافت')} />
                  : <button type="button" onClick={() => open({})} className="btn-soft"><Plus size={16} aria-hidden="true" />مجموعة جديدة</button>}
                {list.length > 0 && <GroupStudents key={courseId} courseId={courseId} groups={list} onMoved={groups.reload} />}
              </div>
            )}
          </Resource>
        )}
      </div>
      {removing && (
        <ConfirmDialog title={`تمسح مجموعة «${removing.name}»؟`} confirmLabel="امسح المجموعة" pending={remove.pending} error={remove.error}
          onConfirm={() => remove.run(removing)} onClose={() => setRemoving(null)}>
          <p>المجموعة فاضية، ومفيش طلاب هيتأثروا.</p>
        </ConfirmDialog>
      )}
    </Modal>
  )
}
