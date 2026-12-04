import { forwardRef } from 'react'
import { Users } from 'lucide-react'
import { EmptyState } from '../../components/ui'
import { fmtReportDate, fmtReportTime } from './reports.config'

/**
 * The printable report. This exact element is printed by the browser and photographed to PDF by lib/pdf.js,
 * so its content and layout are the document: change it only when the document itself should change.
 */
const ReportSheet = forwardRef(function ReportSheet({ data }, ref) {
  return (
    <div ref={ref} className="card bg-white p-8" dir="rtl">
      <ReportHeader period={data.period} course={data.course} student={data.student} />
      {data.rows ? <AcademySheet data={data} /> : <StudentSheet data={data} />}
      <p className="mt-8 border-t border-ink-100 pt-4 text-center text-[11px] text-ink-400">
        تقرير صادر من منصة دروس — {new Date().toLocaleDateString('ar-EG')}
      </p>
    </div>
  )
})

export default ReportSheet

function ReportHeader({ period, course, student }) {
  return (
    <div className="mb-6 border-b border-ink-100 pb-5 text-center">
      <img src="/images/logo.png" alt="" className="mx-auto mb-3 h-14 w-14 object-contain" />
      <h2 className="text-2xl font-black text-ink-800">
        {student ? `تقرير الطالب — ${student.fullName}` : 'تقرير الحضور والدرجات'}
      </h2>
      <p className="mt-2 text-sm text-ink-500">
        {period?.label}
        {period?.from ? ` · من ${period.from} إلى ${period.to}` : ''}
        {course ? ` · ${course.title}` : ''}
      </p>
      {student && <p className="mt-1 text-xs text-ink-400">{student.code}{student.grade ? ` · ${student.grade}` : ''}</p>}
    </div>
  )
}

function Stat({ label, value, suffix = '' }) {
  return (
    <div className="rounded-2xl bg-ink-50 p-4 text-center">
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-black text-ink-800">{value ?? 0}{suffix}</p>
    </div>
  )
}

/** Wide tables scroll sideways on a phone instead of squeezing their columns. */
function TableRegion({ label, children }) {
  return <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto">{children}</div>
}

const HEAD_ROW = 'border-b border-ink-100 text-xs text-ink-500'

function StudentSheet({ data }) {
  const a = data.attendance || {}, g = data.grades || {}
  return (
    <div className="space-y-7">
      <section>
        <h3 className="mb-3 font-extrabold text-ink-800">الحضور</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="عدد الحصص" value={a.total} />
          <Stat label="حضر" value={a.attended} />
          <Stat label="غاب" value={a.absent} />
          <Stat label="تأخّر" value={a.late} />
          <Stat label="نسبة الحضور" value={a.rate} suffix="%" />
        </div>
      </section>

      <section>
        <h3 className="mb-3 font-extrabold text-ink-800">الدرجات</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="عدد التقييمات" value={g.count} />
          <Stat label="المتوسط" value={g.averagePercent} suffix="%" />
          <Stat label="أعلى درجة" value={g.best} suffix="%" />
          <Stat label="أقل درجة" value={g.worst} suffix="%" />
        </div>
        {data.gradeRows?.length > 0 && (
          <div className="mt-4">
            <TableRegion label="جدول الدرجات">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className={HEAD_ROW}>
                    <th scope="col" className="py-2 text-start">التقييم</th><th scope="col" className="text-start">النوع</th><th scope="col" className="text-start">الدرجة</th><th scope="col" className="text-start">النسبة</th><th scope="col" className="text-start">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.gradeRows.map((r) => (
                    <tr key={r.id} className="border-b border-ink-50">
                      <td className="py-2 font-bold">{r.title}</td>
                      <td className="text-xs text-ink-500">{r.category}</td>
                      <td className="tabular-nums">{r.score} / {r.maxScore}</td>
                      <td className="tabular-nums font-bold">{r.percent}%</td>
                      <td className="text-xs text-ink-500">{fmtReportDate(r.recordedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          </div>
        )}
      </section>

      {data.gateDays?.length > 0 && (
        <section>
          <h3 className="mb-3 font-extrabold text-ink-800">سجل الدخول والخروج من الباب</h3>
          <TableRegion label="سجل الدخول والخروج من الباب">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className={HEAD_ROW}>
                  <th scope="col" className="py-2 text-start">اليوم</th><th scope="col" className="text-start">أول دخول</th><th scope="col" className="text-start">آخر خروج</th><th scope="col" className="text-start">مدة التواجد</th>
                </tr>
              </thead>
              <tbody>
                {data.gateDays.map((d) => (
                  <tr key={d.date} className="border-b border-ink-50">
                    <td className="py-2 font-bold">{d.date}</td>
                    <td className="tabular-nums">{fmtReportTime(d.firstIn)}</td>
                    <td className="tabular-nums">{fmtReportTime(d.lastOut)}</td>
                    <td className="tabular-nums text-ink-500">{d.minutesOnSite == null ? '—' : `${Math.floor(d.minutesOnSite / 60)}س ${d.minutesOnSite % 60}د`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
        </section>
      )}
    </div>
  )
}

function AcademySheet({ data }) {
  const t = data.totals || {}
  if (!data.rows?.length) return <EmptyState icon={Users} title="لا توجد بيانات في هذه الفترة" hint="جرّب فترة تانية أو كورس مختلف" />
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="عدد الطلاب" value={t.students} />
        <Stat label="متوسط الدرجات" value={t.averagePercent} suffix="%" />
        <Stat label="متوسط الحضور" value={t.attendanceRate} suffix="%" />
      </div>
      <TableRegion label="جدول الطلاب: الحضور والدرجات">
        <table className="w-full text-start text-sm">
          <thead>
            <tr className={HEAD_ROW}>
              <th scope="col" className="py-2 text-start">#</th><th scope="col" className="text-start">الطالب</th><th scope="col" className="text-start">الكود</th><th scope="col" className="text-start">الصف</th>
              <th scope="col" className="text-start">الحصص</th><th scope="col" className="text-start">حضر</th><th scope="col" className="text-start">غاب</th><th scope="col" className="text-start">الحضور</th><th scope="col" className="text-start">التقييمات</th><th scope="col" className="text-start">المتوسط</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.studentId} className="border-b border-ink-50">
                <td className="py-2 font-black text-ink-500">{r.rank}</td>
                <td className="font-bold">{r.fullName}</td>
                <td className="text-xs text-ink-500">{r.code}</td>
                <td className="text-xs text-ink-500">{r.grade}</td>
                <td className="tabular-nums">{r.sessions}</td>
                <td className="tabular-nums">{r.attended}</td>
                <td className="tabular-nums">{r.absent}</td>
                <td className="tabular-nums">{r.attendanceRate}%</td>
                <td className="tabular-nums">{r.assessments}</td>
                <td className="tabular-nums font-bold">{r.averagePercent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </div>
  )
}
