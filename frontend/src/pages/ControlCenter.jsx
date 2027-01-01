import { useLocation, useSearchParams } from 'react-router-dom'

import { useAuth } from '../lib/auth'
import { Notice } from '../features/_shared'
import AdminsAdmin from '../features/center/AdminsAdmin'
import CentersAdmin from '../features/center/CentersAdmin'
import ControlTabs from '../features/control/ControlTabs'
import CoursesTab from '../features/control/CoursesTab'
import OverviewTab from '../features/control/OverviewTab'
import StudentsTab from '../features/control/StudentsTab'
import TeachersTab from '../features/control/TeachersTab'
import ToolsTab from '../features/control/ToolsTab'
import { DEFAULT_TAB, tabsFor } from '../features/control/control.config'
import { useFlash } from '../features/control/useFlash'
import SystemHealth from '../features/ops/SystemHealth'
import PaymentsAdmin from '../features/payments/PaymentsAdmin'
import Bundles from './Bundles'
import PageHero from '../components/shell/PageHero'
import PlatformSubscriptionsAdmin from '../features/platform-subscriptions/components/PlatformSubscriptionsAdmin'
import PlatformPlansAdmin from '../features/platform-subscriptions/components/PlatformPlansAdmin'
import PlatformSettlementsAdmin from '../features/platform-subscriptions/components/PlatformSettlementsAdmin'
import PlatformBillingAdmin from '../features/platform-subscriptions/components/PlatformBillingAdmin'

/** What each section renders. `flash` is the page's shared message: { say, fail }. */
const PANELS = {
  overview: () => <OverviewTab />,
  teachers: (flash, owner) => <TeachersTab {...flash} owner={owner} />,
  students: (flash) => <StudentsTab {...flash} />,
  courses: (flash) => <CoursesTab {...flash} />,
  packages: () => <Bundles embedded />,
  payments: () => <PaymentsAdmin />,
  tools: (flash) => <ToolsTab {...flash} />,
  system: () => <SystemHealth />,
  centers: () => <CentersAdmin embedded />,
  admins: () => <AdminsAdmin embedded />,
  'platform-subscriptions': (flash) => <PlatformSubscriptionsAdmin {...flash} />,
  'platform-plans': (flash) => <PlatformPlansAdmin {...flash} />,
  'platform-billing': (flash) => <PlatformBillingAdmin {...flash} />,
  settlements: (flash) => <PlatformSettlementsAdmin {...flash} />,
}

/**
 * Head office's control center: the whole platform from one screen — teachers, students (one row per person across
 * all of their teachers), courses and prices, packages with their prices, codes and subscribers — with links out to
 * the detailed screens that already exist (reports, audit, payments...).
 */
export default function ControlCenter() {
  const { user } = useAuth()
  const routed = useLocation()
  const [search] = useSearchParams()
  // Only a super admin manages the other admins; the tab isn't shown to anyone else.
  const owner = user?.role === 'SUPER_ADMIN'
  const tabs = tabsFor(user?.role)
  const requested = search.get('tab') || DEFAULT_TAB
  // A ?tab= this role can't open (or that doesn't exist) shows the overview instead of an empty page; the URL is left as is.
  const tab = tabs.some((t) => t.key === requested) ? requested : DEFAULT_TAB
  // A teacher's page sends its result back here (e.g. "deleted") when it returns to the list.
  const { flash, say, fail, clear } = useFlash(routed.state?.flash)
  const panel = PANELS[tab]

  return (
    <div className="space-y-5">
      <PageHero title="كل المنصة في مكان واحد"
        description="المدرسين والطلاب والكورسات والباقات وأسعارها — وكل تغيير بيتسجل في سجل التدقيق." />
      <ControlTabs tabs={tabs} current={tab} onPick={clear} />
      <Notice tone="danger">{flash.error}</Notice>
      <Notice tone="success">{flash.ok}</Notice>
      {panel?.({ say, fail }, owner)}
    </div>
  )
}
