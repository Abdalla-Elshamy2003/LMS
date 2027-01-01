import { useState } from 'react'
import { KeyRound, UserCheck, UserX } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { fmtDate, fmtNum } from '../../lib/format'
import { BlockDialog } from '../../pages/BlocksPage'
import { DataTable, FilterBar, Ltr, Notice, useDebounced } from '../_shared'
import ResetPasswordModal from './ResetPasswordModal'
import { useFlashAction } from './useFlash'

/** A student's place with one teacher: blocked there, archived there, or simply enrolled. */
function TeacherTag({ link }) {
  const label = link.subject || link.teacher
  if (link.blockedReason) return <Tag tone="danger"><span title={`محظور عند ${link.teacher}: ${link.blockedReason}`}>{label} · محظور</span></Tag>
  if (link.status === 'ARCHIVED') return <Tag tone="neutral">{label} · مؤرشف</Tag>
  return <Tag tone="brand">{label}</Tag>
}

function StatusTag({ student }) {
  if (student.blockedReason) return <Tag tone="danger"><span title={student.blockedReason}>محظور</span></Tag>
  return student.status === 'ACTIVE' ? <Tag tone="success">نشط</Tag> : <Tag tone="danger">موقوف</Tag>
}

const COLUMNS = [
  {
    key: 'fullName', header: 'الطالب', primary: true, sortable: true,
    cell: (s) => (
      <>
        <p className="font-semibold text-ink-900">{s.fullName}</p>
        <p className="text-xs text-ink-500">{s.phone ? <Ltr>{s.phone}</Ltr> : '—'} · منذ {fmtDate(s.joinedAt)}</p>
      </>
    ),
  },
  { key: 'login', header: 'الدخول', cell: (s) => <Ltr className="text-xs text-ink-600">{s.login || s.email || '—'}</Ltr> },
  { key: 'teachers', header: 'المدرسين', cell: (s) => <div className="flex max-w-xs flex-wrap gap-1">{s.teachers.map((t) => <TeacherTag key={t.studentId} link={t} />)}</div> },
  {
    key: 'packages', header: 'الباقة',
    cell: (s) => (s.packages.length
      ? <div className="flex flex-wrap gap-1">{s.packages.map((p) => <Tag key={p} tone="grape">{p}</Tag>)}</div>
      : '—'),
  },
  { key: 'status', header: 'الحالة', cell: (s) => <StatusTag student={s} /> },
]

/** The server's ceiling for this list (AdminQueries). */
const LIMIT = 500
const EMPTY = { title: 'مفيش طلاب مطابقين', hint: 'جرّب بحث تاني' }
const BLOCK_NOTE = 'مش هيقدر يفتح أي مدرس من مدرسينه، وهيشوف السبب لما يحاول يدخل.'

export default function StudentsTab({ say, fail }) {
  const [q, setQ] = useState('')
  const query = useDebounced(q)
  const students = useResource('/admin/students', { params: { q: query || undefined } })
  const [reset, setReset] = useState(null)
  const [blocking, setBlocking] = useState(null)

  // An account stopped the old way (no reason) can still be turned back on; stopping now always goes through a block.
  const reactivate = useFlashAction((s) => api.put(`/admin/students/${s.userId}/active`, { active: true }), {
    fail, fallback: 'تعذّر تغيير حالة الطالب', onSuccess: async (_, s) => { await students.reload(); say(`اترجّع دخول ${s.fullName}`) },
  })
  const unblock = useFlashAction((s) => api.delete(`/admin/students/${s.userId}/block`), {
    fail, fallback: 'تعذّر فك الحظر', onSuccess: async (_, s) => { await students.reload(); say(`اتفك الحظر عن ${s.fullName}`) },
  })

  const rowActions = (s) => {
    const stopped = s.status !== 'ACTIVE'
    const blocked = !stopped && !!s.blockedReason
    return [
      { label: 'تفعيل', icon: UserCheck, hidden: !stopped, disabled: reactivate.pending, onClick: () => reactivate.run(s) },
      { label: 'فك الحظر', icon: UserCheck, hidden: !blocked, disabled: unblock.pending, onClick: () => unblock.run(s) },
      { label: 'كلمة مرور', icon: KeyRound, onClick: () => setReset(s) },
      { label: 'حظر', icon: UserX, danger: true, hidden: stopped || blocked,
        onClick: () => setBlocking({ name: s.fullName, url: `/admin/students/${s.userId}/block`, message: 'platform', note: BLOCK_NOTE }) },
    ]
  }

  return (
    <div className="space-y-4">
      <FilterBar search={{ value: q, onChange: setQ, label: 'بحث في الطلاب', placeholder: 'ابحث بالاسم أو الإيميل أو الموبايل...' }}
        count={students.data ? `${fmtNum(students.data.length)} طالب` : null} active={!!q} onClear={() => setQ('')} />
      {students.data?.length >= LIMIT && <Notice tone="info">بنعرض أول {fmtNum(LIMIT)} طالب. ابحث بالاسم أو الموبايل عشان توصل لحد معيّن.</Notice>}
      <DataTable caption="الطلاب" columns={COLUMNS} rows={students.data} rowKey={(s) => s.userId}
        loading={students.loading} error={students.error} onRetry={students.reload} empty={EMPTY} topic={q ? 'search' : 'students'} rowActions={rowActions} />
      <ResetPasswordModal student={reset} onClose={() => setReset(null)} onSaved={(msg) => { setReset(null); say(msg) }} />
      <BlockDialog target={blocking} onClose={() => setBlocking(null)} fail={fail}
        onDone={async (msg) => { setBlocking(null); await students.reload(); say(msg) }} />
    </div>
  )
}
