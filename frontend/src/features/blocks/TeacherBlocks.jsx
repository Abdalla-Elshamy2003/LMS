import { useMemo, useState } from 'react'
import { Users } from 'lucide-react'
import api from '../../lib/api'
import { fmtDate, fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { DataTable, FilterBar } from '../_shared'
import BlockDialog from './BlockDialog'
import { BlockStatus, BlockToggle, PersonCell } from './BlockParts'
import { blockTarget } from './blocks.config'

const NO_ROWS = []
const statusLabel = (s) => (s.blocked ? 'محظور عندك' : s.platformBlocked ? 'محظور من الإدارة' : undefined)

function Reasons({ student: s }) {
  return (
    <div className="max-w-md whitespace-normal">
      <BlockStatus blocked={s.blocked || s.platformBlocked} label={statusLabel(s)} />
      {s.blocked && <p className="mt-1 text-xs font-semibold text-rose-800">السبب: {s.reason}{s.blockedAt ? ` · من ${fmtDate(s.blockedAt)}` : ''}</p>}
      {s.platformBlocked && <p className="mt-1 text-xs font-semibold text-amber-900">محظور من إدارة المنصة — السبب: {s.platformReason}. الإدارة بس اللي تقدر تفك الحظر ده.</p>}
    </div>
  )
}

/** A teacher, in their own space: block one of their students there, or lift their own block. */
export default function TeacherBlocks({ say, fail }) {
  const context = useResource('/academy-context')
  const academy = context.data?.id ? context.data : null
  const students = useResource(academy ? `/academies/${academy.id}/blocks` : null)
  const [q, setQ] = useState('')
  const [onlyBlocked, setOnlyBlocked] = useState(false)
  const [target, setTarget] = useState(null)
  const lift = useAction(async (s) => {
    try { await api.delete(`/academies/${academy.id}/students/${s.studentId}/block`); await students.reload(); say(`اتفك الحظر عن ${s.fullName}`) }
    catch (e) { fail(e, 'تعذّر فك الحظر') }
  })

  const rows = students.data || NO_ROWS
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter((s) => (!onlyBlocked || s.blocked || s.platformBlocked)
      && (!needle || `${s.fullName} ${s.login} ${s.phone}`.toLowerCase().includes(needle)))
  }, [rows, q, onlyBlocked])
  const loading = context.loading || students.loading

  const columns = [
    { key: 'fullName', header: 'الطالب', sortable: true, cell: (s) => <PersonCell name={s.fullName} login={s.login} phone={s.phone} /> },
    { key: 'blocked', header: 'الحالة', cell: (s) => <Reasons student={s} /> },
    {
      key: 'action', header: 'إجراء', cell: (s) => (
        <BlockToggle blocked={s.blocked} name={s.fullName} pending={lift.pending} onLift={() => lift.run(s)} onBlock={() => setTarget(blockTarget.seat(s, academy))} />
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <FilterBar search={{ value: q, onChange: setQ, label: 'بحث في طلابك', placeholder: 'ابحث باسم الطالب أو اسم المستخدم أو الموبايل...' }}
        count={loading ? null : `${fmtNum(shown.length)} طالب`} active={Boolean(q || onlyBlocked)} onClear={() => { setQ(''); setOnlyBlocked(false) }}>
        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700">
          <input type="checkbox" checked={onlyBlocked} onChange={(e) => setOnlyBlocked(e.target.checked)} className="h-5 w-5 accent-brand-600" />
          المحظورين بس ({fmtNum(rows.filter((s) => s.blocked).length)})
        </label>
      </FilterBar>
      <DataTable caption="طلابك" columns={columns} rows={shown} rowKey={(s) => s.studentId} loading={loading}
        error={context.error || students.error} onRetry={context.error ? context.reload : students.reload}
        empty={{ icon: Users, title: rows.length ? 'مفيش طلاب مطابقين' : 'لسه مفيش طلاب عندك' }} />
      <BlockDialog target={target} onClose={() => setTarget(null)} fail={fail}
        onDone={async (msg) => { setTarget(null); await students.reload(); say(msg) }} />
    </div>
  )
}
