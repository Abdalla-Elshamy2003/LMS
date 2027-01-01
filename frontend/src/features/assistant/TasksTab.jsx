import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { DataTable, FilterBar, FilterChips, Notice, useConfirm } from '../_shared'
import TaskForm from './TaskForm'
import { taskColumns } from './tasks.columns'
import { TASK_FILTERS, matchesTaskFilter } from './desk.config'

/** Tasks the teacher handed over: the teacher creates and deletes, both move a task through its statuses. */
export default function TasksTab({ user }) {
  const isTeacher = user.role === 'TEACHER'
  const tasks = useResource('/assistant/tasks')
  const [filter, setFilter] = useState('OPEN')
  const [formOpen, setFormOpen] = useState(false)
  const change = useAction((request) => request(), { onSuccess: tasks.reload })

  const [confirm, dialog] = useConfirm()

  const visible = useMemo(() => (tasks.data || []).filter((t) => matchesTaskFilter(t, filter)), [tasks.data, filter])
  const setStatus = (t, status) => change.run(() => api.put(`/assistant/tasks/${t.id}/status`, { status }))
  const remove = (t) => confirm({ title: `تمسح مهمة «${t.title}»؟`, label: 'امسح', onConfirm: () => change.run(() => api.delete(`/assistant/tasks/${t.id}`)) })
  const columns = taskColumns({ onStatus: setStatus, pending: change.pending })

  return (
    <div className="space-y-4">
      <FilterBar count={tasks.data ? `${fmtNum(visible.length)} مهمة` : null}
        actions={isTeacher
          ? (
            <button type="button" aria-expanded={formOpen} onClick={() => setFormOpen((v) => !v)} className={formOpen ? 'btn-ghost' : 'btn-primary'}>
              <Plus size={16} aria-hidden="true" />كلّف المساعد بمهمة
            </button>
          )
          : <p className="text-xs font-semibold text-ink-600">المهام بيكلّفك بيها المدرس</p>}>
        <FilterChips label="حالة المهام" value={filter} onChange={setFilter} options={TASK_FILTERS} />
      </FilterBar>

      {isTeacher && formOpen && <TaskForm onCancel={() => setFormOpen(false)} onCreated={() => { setFormOpen(false); tasks.reload() }} />}
      <Notice tone="danger">{change.error}</Notice>

      <DataTable caption="مهام المساعد" columns={columns} rows={visible} loading={tasks.loading} error={tasks.error} onRetry={tasks.reload}
        actionsLabel={(t) => `خيارات ${t.title}`}
        rowActions={isTeacher ? (t) => [{ label: 'حذف المهمة', icon: Trash2, danger: true, disabled: change.pending, onClick: () => remove(t) }] : undefined}
        topic="generic" empty={{ title: 'لا توجد مهام هنا', hint: isTeacher ? 'كلّف مساعدك بمهمة من زر "كلّف المساعد بمهمة".' : 'لسه المدرس ما كلّفكش بمهام.' }} />
      {dialog}
    </div>
  )
}
