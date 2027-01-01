import { useState } from 'react'
import { CalendarCheck, Play, QrCode } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { EmptyState, Resource, Section, SkeletonList, Tag } from '../../components/ui'
import { Notice, Paged, PendingButton } from '../_shared'
import { fmtNum } from '../../lib/format'
import { cairoTime } from '../../lib/cairo'
import { localTime } from '../learning/schedule/schedule.config'
import { SESSION_STATE } from './attendance.config'

/** One line of the day: a weekly slot waiting to start, or a session already there. */
const lines = (today) => [
  ...today.slots.map((slot) => ({ key: `slot-${slot.slotId}`, start: slot.startTime, end: slot.endTime, ...slot })),
  ...today.sessions.map((session) => ({
    key: `session-${session.id}`, start: session.scheduledStart && cairoTime(session.scheduledStart), end: session.scheduledEnd && cairoTime(session.scheduledEnd),
    courseTitle: session.courseTitle, teacherName: session.teacherName, groupName: session.groupName, roomName: session.roomName, title: session.title, session,
  })),
].sort((a, b) => (a.start || '').localeCompare(b.start || ''))

function Line({ line, showTeacher, starting, busy, onStart, onRoster, onQr }) {
  const { session } = line
  const state = session && (SESSION_STATE[session.status] || SESSION_STATE.SCHEDULED)
  const place = [line.groupName, line.roomName, showTeacher && line.teacherName].filter(Boolean).join(' · ')
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5">
      <p className="tabular w-32 shrink-0 text-sm font-semibold text-ink-700">{localTime(line.start)}{line.end && ` — ${localTime(line.end)}`}</p>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold text-ink-900">{line.title}</p>
        <p className="text-xs text-ink-600">{line.courseTitle}{place && ` · ${place}`}</p>
      </div>
      {session ? (
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone={state.tone}>{session.total ? `${fmtNum(session.present + session.late)} حضروا` : state.label}</Tag>
          <button type="button" onClick={() => onRoster(session)} className="btn-soft"><CalendarCheck size={16} aria-hidden="true" />الكشف</button>
          {session.status !== 'CLOSED' && (
            <button type="button" onClick={() => onQr(session)} aria-label={`رمز الحضور لـ ${session.title}`} className="btn-ghost h-11 w-11 !px-0"><QrCode size={17} aria-hidden="true" /></button>
          )}
        </div>
      ) : (
        <PendingButton type="button" pending={starting} disabled={busy} icon={Play} onClick={() => onStart(line)} aria-label={`ابدأ حصة ${line.title}`}>ابدأ الحصة</PendingButton>
      )}
    </li>
  )
}

/** "حصص النهارده": today's weekly schedule, each class one tap away from its roster. */
export default function TodaySessions({ resource, showTeacher, onStarted, onRoster, onQr, addButton }) {
  const [starting, setStarting] = useState(null)
  const start = useAction((line) => api.post(`/attendance/today/${line.slotId}/start`), { onSuccess: onStarted })
  return (
    <Section title="حصص النهارده" description="الحصص اللي في جدولك الأسبوعي جاهزة. دوس «ابدأ الحصة» وسجّل الحضور." action={addButton}>
      <Notice tone="danger" className="mb-3">{start.error}</Notice>
      <Resource resource={resource} skeleton={<SkeletonList rows={3} className="h-14" />}>
        {(today) => {
          const list = lines(today)
          if (!list.length) return <EmptyState compact topic="attendance" title="مفيش حصص في جدول النهارده" hint="عندك حصة زيادة؟ ضيفها من «حصة جديدة»." />
          return (
            <Paged items={list} size={8} noun="حصة">
              {(rows) => (
                <ul className="divide-y divide-ink-100">
                  {rows.map((line) => <Line key={line.key} line={line} showTeacher={showTeacher} busy={start.pending} starting={start.pending && starting === line.key}
                    onStart={(l) => { setStarting(l.key); start.run(l) }} onRoster={onRoster} onQr={onQr} />)}
                </ul>
              )}
            </Paged>
          )
        }}
      </Resource>
    </Section>
  )
}
