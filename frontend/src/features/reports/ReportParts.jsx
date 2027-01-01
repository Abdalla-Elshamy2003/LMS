import { fmtDate } from '../../lib/format'

/** The heading of every periodic report: what, which period, which course or student. */
export function ReportHeader({ period, course, student }) {
  return (
    <div className="mb-6 border-b border-ink-100 pb-5 text-center">
      <img src="/images/logo.png" alt="" className="mx-auto mb-3 h-14 w-14 object-contain" />
      <h2 className="text-2xl font-black text-ink-800">
        {student ? `تقرير الطالب — ${student.fullName}` : 'تقرير الحضور والدرجات'}
      </h2>
      <p className="mt-2 text-sm text-ink-600">
        {period?.label}
        {period?.from ? ` · من ${fmtDate(period.from)} إلى ${fmtDate(period.to)}` : ''}
        {course ? ` · ${course.title}` : ''}
      </p>
      {student && <p className="mt-1 text-xs text-ink-500"><bdi dir="ltr">{student.code}</bdi>{student.grade ? ` · ${student.grade}` : ''}</p>}
    </div>
  )
}

export function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-ink-50 p-4 text-center">
      <p className="text-xs text-ink-600">{label}</p>
      <p className="mt-1 text-2xl font-black text-ink-800">{value}</p>
    </div>
  )
}

export function ReportSignature({ page, className = 'mt-8' }) {
  return (
    <p className={`${className} border-t border-ink-100 pt-4 text-center text-[11px] text-ink-500`}>
      تقرير صادر من منصة دروس — {fmtDate(new Date().toISOString())}{page && ` · ${page}`}
    </p>
  )
}
