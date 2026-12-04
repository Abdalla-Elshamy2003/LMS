import { useEffect, useRef, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { EmptyState, PageHeader, Skeleton } from '../components/ui'
import { exportElementToPdf } from '../lib/pdf'
import { apiErrorMessage } from '../lib/apiError'
import { REPORT_STAFF_ROLES } from '../features/reports/reports.config'
import ReportFilters from '../features/reports/ReportFilters'
import ReportSheet from '../features/reports/ReportSheet'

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

  const [filters, setFilters] = useState(() => ({
    scope: staff ? 'academy' : 'student', range: 'month', month: new Date().toISOString().slice(0, 7), courseId: '', studentId: '',
  }))
  const [courses, setCourses] = useState([])
  const [students, setStudents] = useState([])
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const sheet = useRef(null)

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }))
    if (key === 'scope') setData(null)
  }

  useEffect(() => {
    if (isParent) {
      // Same list the certificates page uses for a parent's children.
      api.get('/students/children')
        .then((r) => {
          const kids = r.data || []
          setStudents(kids)
          if (kids.length === 1) setFilters((f) => ({ ...f, studentId: String(kids[0].id) }))
        })
        .catch(() => setError('تعذّر تحميل قائمة الأبناء'))
      return
    }
    if (!staff) return
    api.get('/courses').then((r) => setCourses(r.data || [])).catch(() => {})
    api.get('/students?size=500').then((r) => setStudents(r.data?.content || r.data || [])).catch(() => {})
  }, [staff, isParent])

  const load = async () => {
    const { scope, range, month, courseId, studentId } = filters
    const params = range === 'month' ? { month } : { term: range }
    if (scope === 'academy' && courseId) params.courseId = courseId
    setBusy(true); setError(''); setData(null)
    try {
      // A student pulling their own report has no idea what their studentId is — /reports/me
      // resolves it from the session instead of making the client look it up first.
      const url = scope === 'academy' ? '/reports/academy'
        : studentId ? `/reports/student/${studentId}` : '/reports/me'
      const { data: d } = await api.get(url, { params })
      setData(d)
    } catch (e) {
      setError(apiErrorMessage(e, 'تعذّر تجهيز التقرير'))
    } finally {
      setBusy(false)
    }
  }

  const download = async () => {
    setExporting(true)
    try {
      await exportElementToPdf(sheet.current, `تقرير-${data?.period?.label || ''}.pdf`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="تقارير الحضور والدرجات"
        description="اختار الفترة والنطاق، واطبع التقرير أو حمّله PDF لتسليمه لولي الأمر أو حفظه في الأرشيف." />

      <ReportFilters filters={filters} onChange={setFilter} staff={staff} isParent={isParent} courses={courses} students={students}
        busy={busy} hasData={Boolean(data)} exporting={exporting} error={error}
        onLoad={load} onPrint={() => window.print()} onDownload={download} />

      {busy && <Skeleton className="h-80 w-full" />}
      {!data && !busy && (
        <div className="card"><EmptyState icon={BarChart3} title="اختار الفترة واضغط اعرض التقرير" hint="التقرير بيغطي الحضور والدرجات في الفترة المحددة" /></div>
      )}
      {data && <ReportSheet ref={sheet} data={data} />}
    </div>
  )
}
