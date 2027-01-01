import { AlertTriangle, Gauge, HardDrive, GraduationCap, Users } from 'lucide-react'
import { ProgressBar } from '../../../components/ui'
import { fmtDateTime } from '../../../lib/format'
import { STUDENT_COUNT_RULES, fmtBytes, meterLevel, roleCopy, usagePercent } from '../subscription'
import { SectionCard, Unavailable } from './ApplicationPrimitives'

const LEVEL = {
  ok: { bar: 'bg-brand-500', text: null },
  warning: { bar: 'bg-amber-500', text: 'وصلت إلى 90% أو أكثر من الحد' },
  full: { bar: 'bg-amber-500', text: 'وصلت إلى الحد' },
  over: { bar: 'bg-rose-500', text: 'تجاوزت الحد' },
}

/**
 * One usage meter. Both the used figure and the limit come from the server; the bar, the percentage and any
 * warning appear only when both are known. A teacher's single seat being full is normal, so it stays neutral.
 */
function Meter({ icon: Icon, label, hint, used, limit, format = (n) => n, neutralWhenFull = false }) {
  const percent = usagePercent(used, limit)
  const level = meterLevel(used, limit)
  const look = level === 'full' && neutralWhenFull ? LEVEL.ok : LEVEL[level]
  // The server sends a null limit for "no limit in the plan"; a missing one is unknown.
  const unlimited = typeof used === 'number' && limit === null
  return (
    <div className="rounded-xl bg-ink-50 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-ink-900"><Icon size={16} className="text-brand-700" aria-hidden="true" /> {label}</p>
        <p className="text-sm font-bold text-ink-700">
          {unlimited ? <><bdi dir="ltr">{format(used)}</bdi> · بلا حد</> : percent == null ? <Unavailable /> : <span dir="ltr">{format(used)} / {format(limit)}</span>}
        </p>
      </div>
      {percent != null && <ProgressBar value={percent} color={look.bar} className="mt-3" />}
      {look?.text && (
        <p className={`mt-2 flex items-center gap-1 text-xs font-bold ${level === 'over' ? 'text-rose-700' : 'text-amber-700'}`}>
          <AlertTriangle size={12} aria-hidden="true" /> {look.text}
        </p>
      )}
      <p className="mt-2 text-xs text-ink-500">{hint}</p>
    </div>
  )
}

/**
 * Teacher seats, active students and storage. `usage` is GET /me/platform-subscription/usage; null while unread.
 * `stacked` lays the three meters one under another, for the half-width column of «اشتراكي» (design 12).
 */
export default function UsageMeters({ role, usage = null, stacked = false }) {
  const copy = roleCopy(role)
  return (
    <SectionCard icon={Gauge} title="الاستخدام الحالي" aside={usage?.measuredAt && <span className="text-xs text-ink-500">محسوب {fmtDateTime(usage.measuredAt)}</span>}>
      <div className={`grid gap-3 ${stacked ? "" : "md:grid-cols-3"}`}>
        <Meter icon={GraduationCap} label={copy.seatsLabel} hint={copy.seatsHint}
          used={usage?.teacherSeats?.used} limit={usage?.teacherSeats?.limit} neutralWhenFull={role === 'TEACHER'} />
        <Meter icon={Users} label="الطلاب النشطون" hint={`${STUDENT_COUNT_RULES.active} ${STUDENT_COUNT_RULES.extra}`}
          used={usage?.activeStudents?.used} limit={usage?.activeStudents?.limit} />
        <Meter icon={HardDrive} label="مساحة التخزين" hint={copy.storageHint}
          used={usage?.storageBytes?.used} limit={usage?.storageBytes?.limit} format={fmtBytes} />
      </div>
    </SectionCard>
  )
}
