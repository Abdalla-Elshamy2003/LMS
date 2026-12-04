import { useCallback } from 'react'
import { CheckCircle2, MessageCircle, Trash2, UserCheck, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { Resource, SkeletonList, Spinner, Tag } from '../../components/ui'
import { ActionNotice, Code, EmptyLine, Figure, IconButton, Money, Notice, PaidToggle, Panel, Phone, TogglePill } from './centerUi'
import { useDeskAction } from './useDeskAction'
import { fmtClock, fmtDay, num, whatsappLink } from './centerUtils'

const METHOD = { QR: 'QR', CODE: 'بالكود', MANUAL: 'يدوي' }

/** The attendance sheet of one group on one day. Remounted (by key) when the group or the day changes. */
export default function AttendanceSheet({ groupId, date, centerName, onPickDate }) {
  const sheet = useResource('/center/attendance', { params: { groupId, date } })
  const desk = useDeskAction(sheet.reload)
  const { run, busyKey } = desk

  const markPresent = useCallback((s) => run({ key: `m${s.studentId}`, call: () => api.post('/center/attendance', { studentId: s.studentId, date }) }), [run, date])
  const togglePaid = useCallback((s) => run({ key: `p${s.attendanceId}`, call: () => api.put(`/center/attendance/${s.attendanceId}/paid`, { paid: !s.paid }) }), [run])
  const unmark = useCallback((s) => window.confirm(`إلغاء حضور ${s.name}؟`)
    && run({ key: `u${s.attendanceId}`, call: () => api.delete(`/center/attendance/${s.attendanceId}`) }), [run])

  return (
    <Resource resource={sheet} skeleton={<SkeletonList rows={4} className="h-24" />}>
      {(data) => (
        <div className="space-y-5">
          <ActionNotice notice={desk.notice} />

          <section className="card p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-extrabold text-ink-900">{data.teacherName} · {data.subject}</h2>
                <p className="mt-1 text-sm text-ink-600">{fmtDay(data.date)} · {data.groupName} · الحصة بـ <Money value={data.price} /></p>
              </div>
              {!data.scheduled && <Tag tone="warning">مش يوم المجموعة</Tag>}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Figure tone="success" label="حضر" value={num(data.present.length)} />
              <Figure tone="danger" label="غاب" value={num(data.absent.length)} />
              <Figure tone="brand" label="اتحصّل" value={<Money value={data.collected} />} />
              <Figure tone="warning" label="لسه" value={<Money value={data.outstanding} />} />
            </div>
          </section>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title={<span className="flex items-center gap-2"><CheckCircle2 size={19} className="text-emerald-700" aria-hidden="true" /> حضروا ({num(data.present.length)})</span>}>
              {data.present.length === 0 ? <EmptyLine>محدش اتسجل لسه.</EmptyLine> : (
                <ul className="divide-y divide-ink-100">
                  {data.present.map((s) => (
                    <li key={s.studentId} className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1 basis-40">
                        <p className="truncate font-semibold text-ink-900">{s.name}</p>
                        <p className="text-xs text-ink-600"><Code>{s.code}</Code> · {fmtClock(s.at)} · {METHOD[s.method] || s.method}</p>
                      </div>
                      {Number(s.amount) > 0 && <PaidToggle paid={s.paid} amount={s.amount} disabled={busyKey === `p${s.attendanceId}`} onClick={() => togglePaid(s)} />}
                      <IconButton label={`إلغاء حضور ${s.name}`} icon={Trash2} tone="danger" disabled={busyKey === `u${s.attendanceId}`} onClick={() => unmark(s)} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title={<span className="flex items-center gap-2"><XCircle size={19} className="text-rose-700" aria-hidden="true" /> غابوا ({num(data.absent.length)})</span>}>
              {data.absent.length === 0 ? <Notice tone="success">مفيش غياب.</Notice> : (
                <ul className="divide-y divide-ink-100">
                  {data.absent.map((s) => {
                    const wa = whatsappLink(s.parentPhone || s.phone,
                      `السلام عليكم، ده ${centerName || 'السنتر'}. ${s.name} غاب النهارده (${fmtDay(data.date)}) حصة ${data.subject} مع ${data.teacherName}.`)
                    const marking = busyKey === `m${s.studentId}`
                    return (
                      <li key={s.studentId} className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                        <div className="min-w-0 flex-1 basis-40">
                          <p className="truncate font-semibold text-ink-900">{s.name}</p>
                          <p className="text-xs text-ink-600"><Code>{s.code}</Code>{s.parentPhone && <> · <Phone value={s.parentPhone} /></>}</p>
                        </div>
                        {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost px-4"><MessageCircle size={16} aria-hidden="true" /> ولي الأمر</a>}
                        <button type="button" disabled={marking} onClick={() => markPresent(s)} className="btn-soft px-4">
                          {marking ? <Spinner className="h-4 w-4" /> : <UserCheck size={16} aria-hidden="true" />} حضر
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Panel>
          </div>

          {data.pastSessions.length > 0 && (
            <Panel title="حصص المجموعة اللي فاتت">
              <div className="flex flex-wrap gap-2">
                {data.pastSessions.map((d) => (
                  <TogglePill key={d} pressed={d === data.date} onClick={() => onPickDate(d)}>{fmtDay(d)}</TogglePill>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}
    </Resource>
  )
}
