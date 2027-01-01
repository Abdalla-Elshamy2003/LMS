import { fmtNum, fmtRate, fmtScore } from '../../lib/format'
import { catLabel } from '../profile/studentProfile.config'
import { ReportHeader, ReportSignature, Stat } from './ReportParts'
import { fmtReportDate, fmtReportTime } from './reports.config'

/** Wide tables scroll sideways on a phone instead of squeezing their columns. */
function ReportTable({ label, headers, children }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto">
      <table className="w-full text-start text-sm">
        <thead><tr className="border-b border-ink-100 text-xs text-ink-600">{headers.map((h) => <th key={h} scope="col" className="py-2 pe-3 text-start">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

const onSite = (minutes) => (minutes == null ? '—' : `${fmtNum(Math.floor(minutes / 60))} س ${fmtNum(minutes % 60)} د`)

/** One student's period: attendance, marks and gate days. The same sheet on screen and on paper. */
export function StudentSheet({ data }) {
  const a = data.attendance || {}, g = data.grades || {}
  return (
    <div className="space-y-7">
      <ReportHeader period={data.period} course={data.course} student={data.student} />
      <section>
        <h3 className="mb-3 font-extrabold text-ink-800">الحضور</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="عدد الحصص" value={fmtNum(a.total)} />
          <Stat label="حضر" value={fmtNum(a.attended)} />
          <Stat label="غاب" value={fmtNum(a.absent)} />
          <Stat label="تأخّر" value={fmtNum(a.late)} />
          <Stat label="نسبة الحضور" value={fmtRate(a.rate)} />
        </div>
        {!a.total && <p className="mt-3 text-sm text-ink-600">لسه مفيش حضور متسجل في الفترة دي.</p>}
      </section>

      <section>
        <h3 className="mb-3 font-extrabold text-ink-800">الدرجات</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="عدد التقييمات" value={fmtNum(g.count)} />
          <Stat label="المتوسط" value={fmtRate(g.averagePercent)} />
          <Stat label="أعلى درجة" value={fmtRate(g.best)} />
          <Stat label="أقل درجة" value={fmtRate(g.worst)} />
        </div>
        {data.gradeRows?.length > 0 && (
          <div className="mt-4">
            <ReportTable label="جدول الدرجات" headers={['التقييم', 'النوع', 'الدرجة', 'النسبة', 'التاريخ']}>
              {data.gradeRows.map((r) => (
                <tr key={r.id} className="border-b border-ink-50">
                  <td className="py-2 pe-3 font-bold">{r.title}</td>
                  <td className="pe-3 text-xs text-ink-600">{catLabel(r.category)}</td>
                  <td className="whitespace-nowrap pe-3"><bdi dir="ltr">{fmtScore(r.score)} / {fmtScore(r.maxScore)}</bdi></td>
                  <td className="pe-3 font-bold">{fmtRate(r.percent)}</td>
                  <td className="whitespace-nowrap text-xs text-ink-600">{fmtReportDate(r.recordedAt)}</td>
                </tr>
              ))}
            </ReportTable>
          </div>
        )}
      </section>

      {data.gateDays?.length > 0 && (
        <section>
          <h3 className="mb-3 font-extrabold text-ink-800">سجل الدخول والخروج من الباب</h3>
          <ReportTable label="سجل الدخول والخروج من الباب" headers={['اليوم', 'أول دخول', 'آخر خروج', 'مدة التواجد']}>
            {data.gateDays.map((d) => (
              <tr key={d.date} className="border-b border-ink-50">
                <td className="whitespace-nowrap py-2 pe-3 font-bold">{fmtReportDate(d.date)}</td>
                <td className="pe-3">{fmtReportTime(d.firstIn)}</td>
                <td className="pe-3">{fmtReportTime(d.lastOut)}</td>
                <td className="text-ink-600">{onSite(d.minutesOnSite)}</td>
              </tr>
            ))}
          </ReportTable>
        </section>
      )}
      <ReportSignature />
    </div>
  )
}
