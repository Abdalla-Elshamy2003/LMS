import { forwardRef } from 'react'
import { ReportHeader, ReportFooter, ReportPage, StatBox } from './ReportChrome'
import { fmtDate, fmtRate } from '../../lib/format'

/** Printable parent report (§47) for one child: where they stand today, over everything recorded so far. */
const ParentReportPrint = forwardRef(function ParentReportPrint({ child }, ref) {
  return (
    <div ref={ref}>
      <ReportPage>
        <ReportHeader title="تقرير المتابعة لولي الأمر" subtitle={fmtDate(new Date().toISOString())} />

        <div className="mt-6 rounded-2xl bg-brand-50 p-5 text-center">
          <p className="text-xl font-black text-ink-900">{child.fullName}</p>
          <p className="text-sm text-ink-500">{child.code} · {child.grade || '—'}</p>
        </div>

        <div className="mt-6 flex gap-4">
          <StatBox label="نسبة الحضور" value={fmtRate(child.attendanceRate)} tone="mint" />
          <StatBox label="متوسط الدرجات" value={fmtRate(child.avgScore)} tone="brand" />
          <StatBox label="الواجبات المكتملة" value={fmtRate(child.homeworkRate)} tone="sun" />
          <StatBox label="المعدل العام" value={fmtRate(child.overallPercent)} tone="grape" />
        </div>

        <div className="mt-8 rounded-2xl border border-ink-100 p-6">
          <p className="mb-3 text-base font-extrabold text-ink-800">ملخص الأداء لحد النهارده</p>
          <p className="leading-relaxed text-ink-600">
            حقق الطالب <strong>{child.fullName}</strong> نسبة حضور <strong>{fmtRate(child.attendanceRate)}</strong>،
            بمتوسط درجات <strong>{fmtRate(child.avgScore)}</strong>، ونسبة إنجاز واجبات <strong>{fmtRate(child.homeworkRate)}</strong>.
            المعدل التراكمي العام للطالب حالياً <strong>{fmtRate(child.overallPercent)}</strong>
            {child.academicStatus === 'AT_RISK' || child.academicStatus === 'NEEDS_ATTENTION'
              ? '، وننصح بمتابعة أقرب مع المدرس لدعم الطالب في الفترة القادمة.'
              : child.overallPercent == null ? '، ولسه مفيش بيانات كفاية للحكم على المستوى.' : '، وهو أداء جيد نتمنى استمراره وتحسّنه.'}
          </p>
        </div>

        <div className="mt-auto">
          <ReportFooter />
        </div>
      </ReportPage>
    </div>
  )
})

export default ParentReportPrint
