import { useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowRight, Download, Sparkles } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState, Skeleton, Spinner } from '../components/ui'
import { exportElementToPdf } from '../lib/pdf'
import StudentReportPrint from '../components/reports/StudentReportPrint'
import StudentNotes from '../features/assistant/StudentNotes'
import { useStudentProfile } from '../features/profile/useStudentProfile'
import { GRADING_ROLES, NOTES_ROLES } from '../features/profile/studentProfile.config'
import StudentHeader, { StudentHero } from '../features/profile/StudentHeader'
import PageHero from '../components/shell/PageHero'
import StudentTimeline from '../features/profile/StudentTimeline'
import { RiskPanel, GuardiansPanel, EnrollmentsPanel } from '../features/profile/StudentSidePanels'
import Gradebook from '../features/profile/Gradebook'
import AiInsightModal from '../features/profile/AiInsightModal'

function ProfileSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-56 w-full" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 w-full lg:col-span-2" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  )
}

export default function StudentProfile() {
  const { id: routeId } = useParams()
  const { user } = useAuth()
  const profile = useStudentProfile(routeId)
  const [exporting, setExporting] = useState(false)
  const [showAi, setShowAi] = useState(false)
  const printRef = useRef(null)

  if (profile.loading) return <><PageHero group={routeId ? 'people' : 'assessment'} /><ProfileSkeleton /></>
  const d = profile.detail
  if (!d) {
    return (
      <>
        <PageHero group={routeId ? 'people' : 'assessment'} />
        <div className="card">
          {profile.failure === 'forbidden' ? (
            <EmptyState topic="students" title="الطالب ده مش ضمن حسابك"
              hint="تقدر تشوف بيانات الطلاب المربوطين بحسابك بس. لو ده ابنك ومش ظاهر، كلّم الإدارة تربطه بحسابك."
              action={<Link to="/app" className="btn-soft">ارجع للرئيسية</Link>} />
          ) : (
            <EmptyState topic="students" title="لم يتم العثور على الطالب"
              hint={profile.failure === 'missing' ? 'الرابط غير صحيح أو الطالب اتشال.' : 'تعذّر تحميل البيانات — جرّب تاني.'}
              action={profile.failure === 'missing'
                ? <Link to="/app" className="btn-soft">ارجع للرئيسية</Link>
                : <button type="button" onClick={profile.retry} className="btn-soft">إعادة المحاولة</button>} />
          )}
        </div>
      </>
    )
  }

  const s = d.summary
  const isStudent = user.role === 'STUDENT'

  const exportReport = async () => {
    setExporting(true)
    try {
      await exportElementToPdf(printRef.current, `تقرير-${s.fullName}.pdf`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <StudentHero detail={d} group={isStudent ? 'assessment' : 'people'} actions={(
        <>
          <button type="button" onClick={() => setShowAi(true)} className="btn-primary">
            <Sparkles size={16} aria-hidden="true" />تحليل الأداء بالذكاء الاصطناعي
          </button>
          <button type="button" onClick={exportReport} disabled={exporting} className="btn-soft">
            {exporting ? <Spinner className="h-4 w-4" /> : <Download size={16} aria-hidden="true" />}
            تصدير تقرير PDF
          </button>
          <Link to={isStudent ? '/app' : '/app/students'} className="btn-ghost">
            <ArrowRight size={16} aria-hidden="true" />{isStudent ? 'عودة للرئيسية' : 'عودة للطلاب'}
          </Link>
        </>
      )} />
      {showAi && <AiInsightModal studentId={profile.resolvedId} studentName={s.fullName} onClose={() => setShowAi(false)} />}

      {/* Off-screen printable report — rasterized into the PDF above */}
      <div style={{ position: 'fixed', top: 0, left: -10000, zIndex: -1 }}>
        <StudentReportPrint ref={printRef} detail={d} grades={profile.grades} timeline={profile.timeline} />
      </div>

      <StudentHeader detail={d} />

      <div className="grid gap-6 lg:grid-cols-3">
        <StudentTimeline className="lg:col-span-2" events={profile.timeline} hasMore={profile.hasMoreTimeline}
          loadingMore={profile.loadingMore} onLoadMore={profile.loadMoreTimeline} />
        <div className="space-y-6">
          <RiskPanel risk={d.risk} />
          <GuardiansPanel guardians={d.guardians} />
          <EnrollmentsPanel enrollments={d.enrollments} />
        </div>
      </div>

      {NOTES_ROLES.includes(user.role) && profile.resolvedId && <StudentNotes studentId={profile.resolvedId} />}

      <Gradebook grades={profile.grades} studentId={profile.resolvedId}
        canGrade={GRADING_ROLES.includes(user.role)} onSaved={profile.reloadGrades} />
    </div>
  )
}
