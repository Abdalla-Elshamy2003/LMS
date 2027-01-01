import { ArrowLeft, ArrowRight, XCircle } from 'lucide-react'
import { TeacherBadge, TeacherChoices } from '../gate/ScanTeacher'
import { Ltr, Notice } from '../_shared'
import { EnrolledCourses } from '../gate/ScanShell'
import { timeOf } from './ScanHistory'

const PANEL = 'rounded-2xl border-2 p-5 sm:p-6'

/**
 * What the last swipe did, large enough to read from the door: an unknown card, a teacher to choose,
 * or the recorded entry / exit. Always says it in words; the colour only backs the words up.
 */
export default function ScanResult({ error, pending, last, busy, onPick }) {
  if (error) {
    return (
      <div role="alert" className={`${PANEL} flex items-center gap-4 border-rose-300 bg-rose-50`}>
        <XCircle size={40} aria-hidden="true" className="shrink-0 text-rose-700" />
        <div>
          <p className="font-display text-xl font-extrabold text-rose-800">كارت غير معروف</p>
          <p className="mt-1 text-sm text-ink-700">{error}</p>
        </div>
      </div>
    )
  }
  if (pending) {
    return (
      <div role="status" className={`${PANEL} border-amber-300 bg-white`}>
        <TeacherChoices result={pending.result} busy={busy} onPick={onPick} />
      </div>
    )
  }
  if (!last) return null
  const isIn = last.direction === 'IN'
  const Arrow = isIn ? ArrowLeft : ArrowRight
  return (
    <div role="status" className={`${PANEL} flex flex-wrap items-center gap-5 ${isIn ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50'}`}>
      <Arrow size={44} aria-hidden="true" className={`shrink-0 ${isIn ? 'text-emerald-700' : 'text-amber-700'}`} />
      <div className="min-w-[180px] flex-1">
        <p className={`font-display text-2xl font-extrabold ${isIn ? 'text-emerald-800' : 'text-amber-900'}`}>{last.message}</p>
        <p className="mt-1 text-lg font-bold text-ink-900">{last.fullName}</p>
        <p className="text-sm text-ink-700"><Ltr>{last.code}</Ltr>{last.grade ? ` · ${last.grade}` : ''}</p>
      </div>
      <TeacherBadge teacher={last.teacher} className="w-full sm:w-auto" />
      <span className="tabular w-full font-display text-3xl sm:w-auto font-extrabold text-ink-900">{timeOf(last.at)}</span>
      <Notice tone="warning" className="w-full">{last.warning}</Notice>
      {last.courses?.some((c) => c.unpaid) && <div className="w-full"><EnrolledCourses courses={last.courses.filter((c) => c.unpaid)} title="كورسات لسه ما اتدفعتش" /></div>}
    </div>
  )
}
