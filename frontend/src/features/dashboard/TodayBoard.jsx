import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Clock3, ExternalLink } from 'lucide-react'
import Pinned from '../../components/board/Pinned'
import { EmptyState, Skeleton } from '../../components/ui'
import AgendaList from '../learning/schedule/AgendaList'
import { DAYS, MODE, localTime } from '../learning/schedule/schedule.config'

const TILE = {
  brand: 'bg-brand-50 text-brand-700', mint: 'bg-mint-50 text-mint-700', grape: 'bg-grape-50 text-grape-700',
  sun: 'bg-sun-50 text-sun-700', success: 'bg-emerald-50 text-emerald-700', danger: 'bg-rose-50 text-rose-700',
  warning: 'bg-amber-50 text-amber-800',
}

const todayLabel = () => new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })

/** One thing to do or know today. `to`/`href` adds the action that does it; `primary` marks the main one. */
export function TodayRow({ icon: Icon, tone = 'brand', title, meta, to, href, cta = 'افتح', primary = false }) {
  const button = primary ? 'btn-primary' : 'btn-soft'
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TILE[tone] || TILE.brand}`}><Icon size={19} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold leading-snug text-ink-900">{title}</p>
        {meta && <p className="mt-0.5 text-sm text-ink-500">{meta}</p>}
      </div>
      {to && <Link to={to} className={`${button} w-full sm:w-auto`}>{cta} <ArrowLeft size={15} aria-hidden="true" /></Link>}
      {href && <a href={href} target="_blank" rel="noreferrer" className={`${button} w-full sm:w-auto`}>{cta} <ExternalLink size={15} aria-hidden="true" /></a>}
    </li>
  )
}

const place = (slot) => [slot.teacherName, slot.roomName || MODE[slot.deliveryMode]].filter(Boolean).join(' · ')

function SessionRows({ today }) {
  if (today.loading) return <li className="py-3"><Skeleton className="h-10 w-full" /></li>
  if (today.error) {
    return (
      <li className="flex flex-wrap items-center gap-3 py-3 text-sm text-ink-600" role="alert">
        تعذّر تحميل جدول اليوم.
        <button type="button" onClick={today.reload} className="btn-ghost">إعادة المحاولة</button>
      </li>
    )
  }
  if (today.sessions.length) {
    return today.sessions.map((s) => (
      <TodayRow key={s.id} icon={Clock3} tone="mint" title={`${s.subject} — ${s.title}`}
        meta={`${localTime(s.startTime)} — ${localTime(s.endTime)} · ${place(s)}`}
        href={s.meetingUrl || undefined} cta="دخول الحصة" />
    ))
  }
  if (today.next) {
    const n = today.next
    return <TodayRow icon={CalendarDays} tone="mint" title={`لا حصص اليوم. أقرب حصة: ${DAYS[n.dayOfWeek]} ${localTime(n.startTime)}`}
      meta={`${n.subject} — ${n.title} · ${place(n)}`} />
  }
  return <TodayRow icon={CalendarDays} tone="mint" title="لا توجد حصص منظمة بعد." />
}

/**
 * The dashboard's opening block: a sheet pinned to the board that answers "what do I do now".
 * `children` are the role's own TodayRow items; `today` (from useToday) adds today's sessions and,
 * on a second sheet, the next hand-ins and exams. Pass `today = null` for roles without a timetable.
 */
export default function TodayBoard({ note, today, children, scheduleLink = true }) {
  const showAgenda = Boolean(today) && !today.loading && !today.error
  return (
    <div className="grid gap-x-5 gap-y-7 pt-3 lg:grid-cols-3">
      <Pinned flat as="section" magnet="sun" aria-labelledby="today-title" className={`p-5 sm:p-6 ${today ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="today-title" className="font-display text-xl font-extrabold text-ink-900 sm:text-2xl">النهارده، {todayLabel()}</h2>
            {note && <p className="mt-1 text-sm text-ink-600">{note}</p>}
          </div>
          {today && scheduleLink && <Link to="/app/schedule" className="btn-ghost">الجدول الكامل <ArrowLeft size={14} aria-hidden="true" /></Link>}
        </div>
        <ul className="mt-3 divide-y divide-ink-100">
          {children}
          {today && <SessionRows today={today} />}
        </ul>
      </Pinned>

      {today && (
        <Pinned flat as="section" magnet="grape" aria-labelledby="agenda-title" className="p-5 sm:p-6">
          <h2 id="agenda-title" className="section-title">تسليمات واختبارات قادمة</h2>
          {today.loading && <Skeleton className="mt-4 h-24 w-full" />}
          {showAgenda && (today.upcoming.length
            ? <div className="mt-1"><AgendaList items={today.upcoming} /></div>
            : <EmptyState compact topic="exams" title="لا توجد تسليمات أو اختبارات قادمة." />)}
        </Pinned>
      )}
    </div>
  )
}
