import { useState } from 'react'
import { BookMarked, Building2, Download, HandCoins, Wallet } from 'lucide-react'
import api from '../../lib/api'
import { downloadCsv } from '../../lib/csv'
import { useResource } from '../../hooks/useResource'
import PageHero from '../../components/shell/PageHero'
import { Resource, Skeleton, Spinner, StatTile } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import AccountsTable from './AccountsTable'
import { ActionNotice, Code, Money, TogglePill } from './centerUi'
import { useDeskAction } from './useDeskAction'
import { cairoToday, fmtDay, num, shiftDay } from './centerUtils'

const monthStart = (iso) => `${iso.slice(0, 8)}01`
const PRESETS = [
  { key: 'today', label: 'النهارده', range: (t) => [t, t] },
  { key: 'week', label: 'آخر ٧ أيام', range: (t) => [shiftDay(t, -6), t] },
  { key: 'month', label: 'الشهر ده', range: (t) => [monthStart(t), t] },
  { key: 'last', label: 'الشهر اللي فات', range: (t) => { const end = shiftDay(monthStart(t), -1); return [monthStart(end), end] } },
]
const DEFAULT_PRESET = PRESETS[2]
const CSV_HEADERS = ['المدرس', 'المادة', 'نسبة السنتر %', 'الحصص', 'الحضور', 'المستحق', 'المحصّل', 'الباقي', 'نصيب السنتر', 'نصيب المدرس', 'كتب اتسلمت', 'دخل الكتب']
const csvRow = (l) => [l.teacherName, l.subject, (l.percents?.length ? l.percents : [l.centerPercent]).join(' / '), l.sessions, l.attendances, l.due, l.collected, l.outstanding, l.centerShare, l.teacherShare, l.booksDelivered, l.booksIncome]
const asMoney = (value) => <Money value={value} />

/** Money for a period: per teacher what was due and collected, the center's cut and the teacher's, books, and who still owes. */
export default function CenterAccounts() {
  const today = cairoToday()
  const [range, setRange] = useState(() => DEFAULT_PRESET.range(today))
  const [preset, setPreset] = useState(DEFAULT_PRESET.key)
  const accounts = useResource('/center/accounts', { params: { from: range[0], to: range[1] } })
  const desk = useDeskAction(accounts.reload)
  const data = accounts.data

  const pick = (p) => { setPreset(p.key); setRange(p.range(today)) }
  const setBound = (index) => (e) => {
    if (!e.target.value) return
    setPreset('')
    setRange(index === 0 ? [e.target.value, range[1]] : [range[0], e.target.value])
  }
  const collect = (u) => desk.run({ key: u.attendanceId, call: () => api.put(`/center/attendance/${u.attendanceId}/paid`, { paid: true }), fail: 'تعذّر الحفظ' })
  const unpaidColumns = [
    {
      key: 'student', header: 'الطالب', primary: true,
      cell: (u) => <p className="font-semibold text-ink-900">{u.studentName} <Code className="text-xs font-normal text-ink-600">{u.code}</Code></p>,
    },
    { key: 'group', header: 'المدرس والمجموعة', cell: (u) => <span className="text-xs text-ink-600">{u.teacherName} · {u.groupName}</span> },
    { key: 'date', header: 'اليوم', cell: (u) => <span className="text-xs text-ink-600">{fmtDay(u.date)}</span> },
    { key: 'amount', header: 'المبلغ', cell: (u) => <Money value={u.amount} className="font-bold text-amber-800" /> },
    {
      key: 'collect', header: <span className="sr-only">استلام</span>, align: 'end',
      cell: (u) => {
        const collecting = desk.busyKey === u.attendanceId
        return (
          <button type="button" disabled={collecting} onClick={() => collect(u)} className="btn-soft px-4">
            {collecting ? <Spinner className="h-4 w-4" /> : <HandCoins size={16} aria-hidden="true" />} استلمت
          </button>
        )
      },
    },
  ]
  const exportCsv = () => downloadCsv(`center-accounts-${range[0]}-${range[1]}.csv`, CSV_HEADERS, [...data.teachers, data.generalBooks, data.totals].map(csvRow))

  return (
    <div className="space-y-5">
      <PageHero actions={data && <button type="button" onClick={exportCsv} className="btn-ghost"><Download size={16} aria-hidden="true" /> Excel</button>} />
      <div className="card flex flex-wrap items-end gap-x-4 gap-y-3 p-3 sm:p-4">
        <div role="group" aria-label="الفترة" className="flex flex-wrap gap-2">
          {PRESETS.map((p) => <TogglePill key={p.key} pressed={preset === p.key} onClick={() => pick(p)}>{p.label}</TogglePill>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-ink-600">أو من
            <input type="date" className="input w-auto" value={range[0]} max={range[1]} onChange={setBound(0)} />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-600">لحد
            <input type="date" className="input w-auto" value={range[1]} min={range[0]} max={today} onChange={setBound(1)} />
          </label>
        </div>
      </div>

      <ActionNotice notice={desk.notice} />
      <Resource resource={accounts} skeleton={<AccountsSkeleton />}>
        {({ totals: t, teachers, generalBooks, unpaid }) => (
          <div className="space-y-5" aria-busy={accounts.loading}>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatTile icon={HandCoins} tone="success" label="اتحصّل من الحصص" value={t.collected} format={asMoney} hint={<>من <Money value={t.due} /> مستحق</>} />
              <StatTile icon={Wallet} tone="sun" label="لسه متحصّلش" value={t.outstanding} format={asMoney} hint={`${num(unpaid.length)} حضور`} />
              <StatTile icon={Building2} tone="brand" label="نصيب السنتر" value={t.centerShare} format={asMoney} hint={<>والمدرسين <Money value={t.teacherShare} /></>} />
              <StatTile icon={BookMarked} tone="mint" label="دخل الكتب" value={t.booksIncome} format={asMoney} hint={`${num(t.booksDelivered)} كتاب اتسلم`} />
            </div>

            <section className="space-y-3" aria-labelledby="accounts-teachers">
              <h2 id="accounts-teachers" className="section-title">حساب كل مدرس</h2>
              <AccountsTable teachers={teachers} generalBooks={generalBooks} totals={t} />
            </section>

            <section className="space-y-3" aria-labelledby="accounts-unpaid">
              <h2 id="accounts-unpaid" className="section-title">لسه متحصّلش ({num(unpaid.length)})</h2>
              <DataTable caption="لسه متحصّلش" columns={unpaidColumns} rows={unpaid} rowKey={(u) => u.attendanceId} topic="payments"
                empty={{ title: 'كله دفع في الفترة دي.' }} />
            </section>
          </div>
        )}
      </Resource>
    </div>
  )
}

function AccountsSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="جارٍ التحميل">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
