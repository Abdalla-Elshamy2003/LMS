import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Layers, MessageSquare } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { fmtNum } from '../lib/format'
import PageHero from '../components/shell/PageHero'
import { DataTable, TabPanel, Tabs } from '../features/_shared'
import { LEAD_COLUMNS } from '../features/ops/leadColumns'
import PlatformApplicationsList from '../features/platform-subscriptions/components/PlatformApplicationsList'
import SubscriptionApplicationDetails from '../features/platform-subscriptions/components/SubscriptionApplicationDetails'

const INQUIRIES = 'inquiries'
const APPLICATIONS = 'applications'
const TABS = [
  { key: INQUIRIES, label: 'استفسارات عامة', icon: MessageSquare },
  { key: APPLICATIONS, label: 'طلبات الاشتراك', icon: Layers },
]
const NO_LEADS = { title: 'لا توجد طلبات تواصل بعد', hint: 'أي رسالة من صفحة «تواصل معنا» هتظهر هنا.' }

/** Messages from the public contact page (GET /api/leads), quote requests included. */
function Inquiries() {
  const leads = useResource('/leads')
  return (
    <div className="space-y-4">
      {leads.data && <p className="tabular text-sm text-ink-600">{fmtNum(leads.data.length)} طلب تواصل من صفحة «تواصل معنا» العامة</p>}
      <DataTable caption="طلبات التواصل" columns={LEAD_COLUMNS} rows={leads.data} loading={leads.loading}
        error={leads.error} onRetry={leads.reload} topic="messages" empty={NO_LEADS} />
    </div>
  )
}

/**
 * «طلبات التواصل»: two inboxes with separate sources, ids and permissions. Subscription applications are the
 * platform's and only offered to a SUPER_ADMIN (the server decides again); ?application=<id> is an application's
 * internal id, never a lead's.
 */
export default function Leads() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const canReadApplications = user?.role === 'SUPER_ADMIN'
  const selectedId = params.get('application')
  const tab = canReadApplications && (selectedId || params.get('tab') === APPLICATIONS) ? APPLICATIONS : INQUIRIES
  const openApplication = useCallback((id) => setParams({ tab: APPLICATIONS, application: String(id) }), [setParams])

  return (
    <div className="space-y-4">
      <PageHero />
      {canReadApplications && <Tabs label="نوع الطلبات" tabs={TABS} value={tab} onChange={(key) => setParams({ tab: key })} />}
      {!canReadApplications ? <Inquiries /> : (
        <TabPanel tab={tab}>
          {tab === INQUIRIES && <Inquiries />}
          {tab === APPLICATIONS && (/^\d+$/.test(selectedId || '')
            ? <SubscriptionApplicationDetails key={selectedId} id={selectedId} onBack={() => setParams({ tab: APPLICATIONS })} />
            : <PlatformApplicationsList onOpen={openApplication} />)}
        </TabPanel>
      )}
    </div>
  )
}
