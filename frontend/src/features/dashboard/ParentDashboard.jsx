import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Users } from 'lucide-react'
import { EmptyState, HeroFact } from '../../components/ui'
import { ACADEMIC_STATUS, fmtNum, fmtRate } from '../../lib/format'
import ParentReportPrint from '../../components/reports/ParentReportPrint'
import { Notice } from '../_shared'
import DashboardBanner from './DashboardBanner'
import TodayBoard, { TodayRow } from './TodayBoard'
import ChildCard from './ChildCard'
import ChildDetailModal from './ChildDetailModal'
import { NEEDS_FOLLOW_UP, PARENT_SHORTCUTS } from './dashboard.config'
import { useChildDetails } from './useChildDetails'
import { useToday } from './useToday'

export default function ParentDashboard({ user, data }) {
  const children = data?.children || []
  const today = useToday()
  const { details, reload } = useChildDetails(children)
  const printRefs = useRef({})
  const [exportingId, setExportingId] = useState(null)
  const [exportError, setExportError] = useState('')
  const [active, setActive] = useState(null)
  const followUp = children.filter((c) => NEEDS_FOLLOW_UP.includes(c.academicStatus))

  const exportChild = async (child) => {
    setExportingId(child.id)
    setExportError('')
    try {
      // The PDF tooling is heavy and only needed on this click, so it is loaded here.
      const { exportElementToPdf } = await import('../../lib/pdf')
      await exportElementToPdf(printRefs.current[child.id], `تقرير-${child.fullName}.pdf`)
    } catch {
      setExportError(`تقرير ${child.fullName} ما اتجهزش. جرّب تاني.`)
    } finally {
      setExportingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <DashboardBanner user={user} description="متابعة أبنائك من الدراسة وحتى التواصل مع المدرس"
        actions={PARENT_SHORTCUTS.map(({ to, label, icon: Icon }, i) => (
          <Link key={to} to={to} className={i === PARENT_SHORTCUTS.length - 1 ? 'btn-primary' : 'btn-soft'}>
            <Icon size={16} aria-hidden="true" /> {label}
          </Link>
        ))}>
        <HeroFact icon={Users} label="أبناؤك" value={fmtNum(children.length)} />
        <HeroFact icon={AlertTriangle} label="يحتاج متابعة" value={fmtNum(followUp.length)} />
      </DashboardBanner>
      <TodayBoard today={today}>
        {followUp.map((c) => (
          <TodayRow key={c.id} icon={AlertTriangle} tone="warning" title={`${c.fullName}: ${ACADEMIC_STATUS[c.academicStatus]?.label}`}
            meta={`حضور ${fmtRate(c.attendanceRate)} · معدل ${fmtRate(c.overallPercent)}`} to={`/app/students/${c.id}`} cta="افتح الملف" />
        ))}
        {children.length > 0 && followUp.length === 0 && (
          <TodayRow icon={CheckCircle2} tone="success" title="لا أحد من أبنائك مصنَّف «يحتاج متابعة» الآن." />
        )}
      </TodayBoard>

      {/* Off-screen printable report per child */}
      <div aria-hidden="true" style={{ position: 'fixed', top: 0, left: -10000, zIndex: -1 }}>
        {children.map((c) => (
          <ParentReportPrint key={c.id} ref={(el) => { printRefs.current[c.id] = el }} child={c} />
        ))}
      </div>

      <Notice tone="danger">{exportError}</Notice>
      {children.length === 0 ? (
        <div className="card"><EmptyState topic="students" title="لا يوجد أبناء مرتبطون بحسابك" /></div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {children.map((c) => (
            <ChildCard key={c.id} child={c} detail={details[c.id]} exporting={exportingId === c.id}
              onOpen={() => setActive(c)} onExport={() => exportChild(c)} />
          ))}
        </div>
      )}

      {active && <ChildDetailModal child={active} detail={details[active.id]} onRetry={() => reload(active.id)} onClose={() => setActive(null)} />}
    </div>
  )
}
