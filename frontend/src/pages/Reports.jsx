import { useState } from 'react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { cairoMonth } from '../lib/cairo'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, Skeleton } from '../components/ui'
import { REPORT_STAFF_ROLES } from '../features/reports/reports.config'
import ReportFilters from '../features/reports/ReportFilters'
import ReportDocument from '../features/reports/ReportDocument'
import { AcademyView } from '../features/reports/AcademyReport'
import { ReportHeader } from '../features/reports/ReportParts'
import { StudentSheet } from '../features/reports/StudentReport'
import { useReportPaper } from '../features/reports/useReportPaper'
import PageHero from '../components/shell/PageHero'

const fetchReport = ({ scope, range, month, courseId, student }) => {
  const params = range === 'month' ? { month } : { term: range }
  if (scope === 'academy' && courseId) params.courseId = courseId
  // A student pulling their own report has no idea what their studentId is — /reports/me
  // resolves it from the session instead of making the client look it up first.
  return api.get(scope === 'academy' ? '/reports/academy' : student ? `/reports/student/${student.id}` : '/reports/me', { params })
}

/**
 * Periodic attendance + grade reports (monthly / term).
 *
 * The backend returns aggregates only; the printable document is built here, then photographed to
 * PDF by lib/pdf.js — which is how the certificates already work, and which sidesteps Arabic
 * shaping and font embedding entirely because the browser has already laid the text out.
 */
export default function Reports() {
  const { user } = useAuth()
  const staff = REPORT_STAFF_ROLES.includes(user.role)
  // A parent has no student record of their own, so /reports/me would fail for them — they always
  // report on one of their children, picked from the list below.
  const isParent = user.role === 'PARENT'

  const [filters, setFilters] = useState(() => ({ scope: staff ? 'academy' : 'student', range: 'month', month: cairoMonth(), courseId: '', student: null }))
  const [data, setData] = useState(null)
  const courses = useResource(staff ? '/attendance/courses' : null, { initial: [] })
  const kids = useResource(isParent ? '/students/children' : null, { initial: [] })
  const report = useAction(fetchReport, { onSuccess: setData, fallback: 'تعذّر تجهيز التقرير' })
  const paper = useReportPaper(`تقرير-${data?.student?.fullName ? `${data.student.fullName}-` : ''}${data?.period?.label || ''}.pdf`)

  // An only child needs no choosing.
  const chosen = isParent && !filters.student && kids.data?.length === 1 ? { ...filters, student: kids.data[0] } : filters
  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }))
    if (key === 'scope') setData(null)
  }
  const load = () => { setData(null); report.run(chosen) }

  return (
    <div className="space-y-5">
      <PageHero title="تقارير الحضور والدرجات"
        description="اختار الفترة والنطاق، واطبع التقرير أو حمّله PDF لتسليمه لولي الأمر أو حفظه في الأرشيف." />

      <ReportFilters filters={chosen} onChange={setFilter} staff={staff} isParent={isParent} courses={courses.data} kids={kids.data || []}
        busy={report.pending} hasData={Boolean(data)} exporting={paper.mode} progress={paper.progress} error={report.error || kids.error || paper.error}
        onLoad={load} onPrint={paper.print} onDownload={paper.download} />

      {report.pending && <Skeleton className="h-80 w-full" />}
      {!data && !report.pending && (
        <div className="card"><EmptyState topic="generic" title="اختار الفترة واضغط اعرض التقرير" hint="التقرير بيغطي الحضور والدرجات في الفترة المحددة" /></div>
      )}
      {data && (
        <div className="card bg-white p-4 sm:p-8">
          {data.rows ? <><ReportHeader period={data.period} course={data.course} /><AcademyView data={data} /></> : <StudentSheet data={data} />}
        </div>
      )}
      {data && paper.mode && <ReportDocument data={data} />}
    </div>
  )
}
