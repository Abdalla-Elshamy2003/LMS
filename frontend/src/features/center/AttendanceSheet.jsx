import { useCallback } from 'react'
import { CheckCircle2, MessageCircle, Trash2, UserCheck, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { Resource, Section, SkeletonList, Spinner, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { ActionNotice, Code, Figure, IconButton, Money, PaidToggle, Phone, TogglePill } from './centerUi'
import { useDeskAction } from './useDeskAction'
import { useConfirm } from '../_shared'
import { cairoDate } from '../../lib/cairo'
import { fmtClock, fmtDay, num, whatsappLink } from './centerUtils'

const METHOD = { QR: 'QR', CODE: 'بالكود', MANUAL: 'يدوي' }

const studentCell = (extra) => (s) => (
  <div className="min-w-0">
    <p className="truncate font-semibold text-ink-900">{s.name}</p>
    <p className="text-xs text-ink-600"><Code>{s.code}</Code>{extra?.(s)}</p>
  </div>
)

/** A titled list on the sheet: a heading with its icon and count, then the shared table. */
function SheetList({ id, icon: Icon, tone, title, count, children }) {
  return (
    <section className="min-w-0 space-y-3" aria-labelledby={id}>
      <h2 id={id} className="section-title flex items-center gap-2"><Icon size={19} className={tone} aria-hidden="true" /> {title} ({num(count)})</h2>
      {children}
    </section>
  )
}

/** The attendance sheet of one group on one day. Remounted (by key) when the group or the day changes. */
export default function AttendanceSheet({ groupId, date, centerName, onPickDate }) {
  const sheet = useResource('/center/attendance', { params: { groupId, date } })
  const desk = useDeskAction(sheet.reload)
  const { run, busyKey } = desk
  const [confirm, dialog] = useConfirm()

  const markPresent = useCallback((s) => run({ key: `m${s.studentId}`, call: () => api.post('/center/attendance', { studentId: s.studentId, date }) }), [run, date])
  const togglePaid = useCallback((s) => run({ key: `p${s.attendanceId}`, call: () => api.put(`/center/attendance/${s.attendanceId}/paid`, { paid: !s.paid }) }), [run])
  const unmark = useCallback((s) => confirm({
    title: `تلغي حضور ${s.name}؟`, label: 'الغي الحضور',
    onConfirm: () => run({ key: `u${s.attendanceId}`, call: () => api.delete(`/center/attendance/${s.attendanceId}`) }),
  }), [run, confirm])

  return (
    <Resource resource={sheet} skeleton={<SkeletonList rows={4} className="h-24" />}>
      {(data) => {
        const presentColumns = [
          { key: 'name', header: 'الطالب', primary: true, cell: studentCell((s) => <> · {fmtClock(s.at)} · {METHOD[s.method] || s.method}</>) },
          {
            key: 'paid', header: 'الحصة',
            cell: (s) => (Number(s.amount) > 0
              ? <PaidToggle paid={s.paid} amount={s.amount} disabled={busyKey === `p${s.attendanceId}`} onClick={() => togglePaid(s)} />
              : <span className="text-xs text-ink-400">—</span>),
          },
          {
            key: 'undo', header: <span className="sr-only">إلغاء الحضور</span>, align: 'end',
            cell: (s) => <IconButton label={`إلغاء حضور ${s.name}`} icon={Trash2} tone="danger" disabled={busyKey === `u${s.attendanceId}`} onClick={() => unmark(s)} />,
          },
        ]
        const absentColumns = [
          { key: 'name', header: 'الطالب', primary: true, cell: studentCell((s) => s.parentPhone && <> · <Phone value={s.parentPhone} /></>) },
          {
            key: 'actions', header: <span className="sr-only">إجراءات</span>, align: 'end',
            cell: (s) => {
              const wa = whatsappLink(s.parentPhone || s.phone,
                `السلام عليكم، ده ${centerName || 'السنتر'}. ${s.name} غاب ${data.date === cairoDate() ? 'النهارده' : 'يوم'} (${fmtDay(data.date)}) حصة ${data.subject} مع ${data.teacherName}.`)
              const marking = busyKey === `m${s.studentId}`
              return (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost px-4"><MessageCircle size={16} aria-hidden="true" /> ولي الأمر</a>}
                  <button type="button" disabled={marking} onClick={() => markPresent(s)} className="btn-soft px-4">
                    {marking ? <Spinner className="h-4 w-4" /> : <UserCheck size={16} aria-hidden="true" />} حضر
                  </button>
                </div>
              )
            },
          },
        ]

        return (
          <div className="space-y-5">
            <ActionNotice notice={desk.notice} />
            {dialog}

            <Section title={`${data.teacherName} · ${data.subject}`}
              description={<>{fmtDay(data.date)} · {data.groupName} · الحصة بـ <Money value={data.price} /></>}
              action={!data.scheduled && <Tag tone="warning">مش يوم المجموعة</Tag>}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Figure tone="success" label="حضر" value={num(data.present.length)} />
                <Figure tone="danger" label="غاب" value={num(data.absent.length)} />
                <Figure tone="brand" label="اتحصّل" value={<Money value={data.collected} />} />
                <Figure tone="warning" label="لسه" value={<Money value={data.outstanding} />} />
              </div>
            </Section>

            <div className="grid items-start gap-5 lg:grid-cols-2">
              <SheetList id="sheet-present" icon={CheckCircle2} tone="text-emerald-700" title="حضروا" count={data.present.length}>
                <DataTable caption="حضروا" columns={presentColumns} rows={data.present} rowKey={(s) => s.studentId} topic="attendance"
                  dense minWidth="min-w-[24rem]" empty={{ title: 'محدش اتسجل لسه.', compact: true }} />
              </SheetList>
              <SheetList id="sheet-absent" icon={XCircle} tone="text-rose-700" title="غابوا" count={data.absent.length}>
                <DataTable caption="غابوا" columns={absentColumns} rows={data.absent} rowKey={(s) => s.studentId} topic="attendance"
                  dense minWidth="min-w-[24rem]" empty={{ title: 'مفيش غياب.', compact: true }} />
              </SheetList>
            </div>

            {data.pastSessions.length > 0 && (
              <Section title="حصص المجموعة اللي فاتت">
                <div className="flex flex-wrap gap-2">
                  {data.pastSessions.map((d) => (
                    <TogglePill key={d} pressed={d === data.date} onClick={() => onPickDate(d)}>{fmtDay(d)}</TogglePill>
                  ))}
                </div>
              </Section>
            )}
          </div>
        )
      }}
    </Resource>
  )
}
