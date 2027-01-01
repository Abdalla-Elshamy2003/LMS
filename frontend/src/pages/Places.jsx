import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtNum } from '../lib/format'
import { useAction, useResource } from '../hooks/useResource'
import { ConfirmDialog, DataTable, Ltr, Notice } from '../features/_shared'
import { BranchForm, RoomForm } from '../features/org/PlaceForms'
import PageHero from '../components/shell/PageHero'

const BRANCH_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN'] // as the server: an academic manager looks after the rooms only
const KIND = { branch: { url: '/org/branches', name: 'الفرع' }, room: { url: '/org/rooms', name: 'القاعة' } }
const bold = (row) => <span className="font-semibold text-ink-900">{row.name}</span>

const BRANCH_COLUMNS = [
  { key: 'name', header: 'الفرع', primary: true, sortable: true, cell: bold },
  { key: 'address', header: 'العنوان', cell: (b) => b.address || '—' },
  { key: 'phone', header: 'التليفون', cell: (b) => (b.phone ? <Ltr>{b.phone}</Ltr> : '—') },
]

/** The academy's branches and the rooms in them, which the schedule, groups and sessions choose from. */
export default function Places() {
  const { user } = useAuth()
  const branches = useResource('/org/branches', { initial: [] })
  const rooms = useResource('/org/rooms', { initial: [] })
  const [dialog, setDialog] = useState(null) // { kind: 'branch' | 'room', row, removing }
  const [message, setMessage] = useState('')
  const done = (text) => { setDialog(null); setMessage(text); branches.reload(); rooms.reload() }
  const remove = useAction((d) => api.delete(`${KIND[d.kind].url}/${d.row.id}`), { onSuccess: (_, d) => done(`${KIND[d.kind].name} اتمسح${d.kind === 'room' ? 'ت' : ''}`) })
  const open = (next) => { setMessage(''); remove.clearError(); setDialog(next) }

  const mayBranch = BRANCH_ROLES.includes(user.role)
  const branchName = (id) => branches.data?.find((b) => b.id === id)?.name || '—'
  const roomColumns = [
    { key: 'name', header: 'القاعة', primary: true, sortable: true, cell: bold },
    { key: 'branchId', header: 'الفرع', cell: (r) => branchName(r.branchId) },
    { key: 'capacity', header: 'السعة', sortable: true, cell: (r) => `${fmtNum(r.capacity)} طالب` },
    { key: 'extras', header: 'التجهيز', cell: (r) => [r.hasProjector && 'بروجيكتور', r.hasAc && 'تكييف'].filter(Boolean).join('، ') || '—' },
  ]
  const actions = (kind) => (row) => [
    { label: 'تعديل', icon: Pencil, onClick: () => open({ kind, row }) },
    { label: 'مسح', icon: Trash2, danger: true, onClick: () => open({ kind, row, removing: true }) },
  ]
  const add = (kind, label) => <button type="button" onClick={() => open({ kind })} className="btn-soft"><Plus size={16} aria-hidden="true" />{label}</button>
  const formProps = { onClose: () => setDialog(null), onSaved: () => done('اتحفظ') }

  return (
    <div className="space-y-6">
      <PageHero />
      <Notice tone="success">{message}</Notice>
      <section className="space-y-3" aria-labelledby="branches-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="branches-title" className="section-title">الفروع</h2>{mayBranch && add('branch', 'فرع جديد')}
        </div>
        <DataTable caption="الفروع" columns={BRANCH_COLUMNS} rows={branches.data} loading={branches.loading} error={branches.error} onRetry={branches.reload}
          rowActions={mayBranch ? actions('branch') : undefined} topic="generic" skeletonRows={2} empty={{ title: 'لسه مفيش فروع', hint: 'ضيف فرع عشان تقدر تضيف فيه قاعات.' }} />
      </section>
      <section className="space-y-3" aria-labelledby="rooms-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="rooms-title" className="section-title">القاعات</h2>{branches.data?.length > 0 && add('room', 'قاعة جديدة')}
        </div>
        <DataTable caption="القاعات" columns={roomColumns} rows={rooms.data} loading={rooms.loading} error={rooms.error} onRetry={rooms.reload}
          rowActions={actions('room')} topic="generic" skeletonRows={3} empty={{ title: 'لسه مفيش قاعات', hint: 'القاعات بتظهر في الجدول والمجموعات وحصص الحضور.' }} />
      </section>

      {dialog?.kind === 'branch' && !dialog.removing && <BranchForm branch={dialog.row} {...formProps} />}
      {dialog?.kind === 'room' && !dialog.removing && <RoomForm room={dialog.row} branches={branches.data} {...formProps} />}
      {dialog?.removing && (
        <ConfirmDialog title={`تمسح «${dialog.row.name}»؟`} confirmLabel="امسح" pending={remove.pending} error={remove.error}
          onConfirm={() => remove.run(dialog)} onClose={() => setDialog(null)}>
          <p>مفيش رجوع بعد المسح.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
