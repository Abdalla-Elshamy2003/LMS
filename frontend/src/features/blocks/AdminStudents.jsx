import { useState } from 'react'
import { LockKeyhole, LockKeyholeOpen } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { DataTable, FilterBar } from '../_shared'
import { BlockStatus, BlockToggle, PersonCell } from './BlockParts'
import { useDebounced } from '../_shared'
import { blockTarget } from './blocks.config'

/** One of the student's seats with a teacher: blocked there, archived, or active. */
function SeatTag({ seat }) {
  if (seat.blockedReason) return <Tag tone="danger" icon={LockKeyhole}>{seat.teacher} · محظور: {seat.blockedReason}</Tag>
  if (seat.status === 'ARCHIVED') return <Tag>{seat.teacher} · مؤرشف</Tag>
  return <Tag tone="brand">{seat.teacher}</Tag>
}

/** Head office searches every student, blocks one on the whole platform, or lifts any block (a teacher's own included). */
export default function AdminStudents({ onLift, onBlock, pending }) {
  const [q, setQ] = useState('')
  const term = useDebounced(q)
  const students = useResource('/admin/students', { params: { q: term || undefined } })
  const refresh = students.reload
  const liftThen = async (row) => { await onLift(row); refresh() }

  const columns = [
    { key: 'fullName', header: 'الطالب', primary: true, sortable: true, cell: (s) => <PersonCell name={s.fullName} login={s.login || s.email} phone={s.phone} /> },
    {
      key: 'teachers', header: 'المدرسين', cell: (s) => (
        <div className="flex max-w-sm flex-wrap gap-1 whitespace-normal">
          {s.teachers.length ? s.teachers.map((t) => <SeatTag key={t.studentId} seat={t} />) : '—'}
        </div>
      ),
    },
    {
      key: 'blockedReason', header: 'الحالة', cell: (s) => (
        <div className="max-w-sm whitespace-normal">
          <BlockStatus blocked={!!s.blockedReason} />
          {s.blockedReason && <p className="mt-1 text-xs font-semibold text-rose-800">محظور من المنصة — السبب: {s.blockedReason}</p>}
        </div>
      ),
    },
    {
      key: 'action', header: 'إجراء', cell: (s) => (
        <BlockToggle blocked={!!s.blockedReason} name={s.fullName} pending={pending} blockLabel="حظر من المنصة"
          onLift={() => liftThen({ kind: 'STUDENT', userId: s.userId, name: s.fullName })} onBlock={() => onBlock(blockTarget.student(s, refresh))} />
      ),
    },
  ]
  const seatLifts = (s) => s.teachers.filter((t) => t.blockedReason).map((t) => ({
    label: `فك حظر ${t.teacher}`, icon: LockKeyholeOpen, disabled: pending,
    onClick: () => liftThen({ kind: 'SEAT', studentId: t.studentId, name: `${s.fullName} عند ${t.teacher}` }),
  }))

  return (
    <div className="space-y-4">
      <FilterBar search={{ value: q, onChange: setQ, label: 'بحث في الطلاب', placeholder: 'ابحث بالاسم أو اسم المستخدم أو الموبايل...' }}
        count={students.data ? `${fmtNum(students.data.length)} طالب` : null} active={Boolean(q)} onClear={() => setQ('')} />
      <DataTable caption="الطلاب" columns={columns} rows={students.data || []} rowKey={(s) => s.userId} rowActions={seatLifts}
        loading={students.loading} error={students.error} onRetry={students.reload}
        topic={q ? 'search' : 'students'} empty={{ title: 'مفيش طلاب مطابقين', hint: 'جرّب بحث تاني' }} />
    </div>
  )
}
