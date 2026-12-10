import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useResource } from '../hooks/useResource'
import { fmtNum } from '../lib/format'
import { EmptyState, ErrorState, PageLoader } from '../components/ui'
import { DataTable } from '../features/_shared'
import { LEAD_COLUMNS, leadApplicationColumn } from '../features/ops/leadColumns'
import PageHero from '../components/shell/PageHero'
import ApplicationsToolbar from '../features/platform-subscriptions/components/ApplicationsToolbar'
import SubscriptionApplicationDetails from '../features/platform-subscriptions/components/SubscriptionApplicationDetails'
import { DEFAULT_FILTERS, filterEntries, toEntry } from '../features/platform-subscriptions/applications'

const NO_LEADS = { title: 'لا توجد طلبات تواصل بعد', hint: 'أي طلب يُرسل من صفحة «تواصل معنا» العامة يظهر هنا.' }
const NO_MATCHES = { title: 'لا توجد نتائج مطابقة', hint: 'جرّب تغيير البحث أو الفلاتر.' }

/** One application on this route (?application=<id>), read from the list already loaded: no second request. */
function ApplicationView({ leads, entries, id, onBack }) {
  if (leads.loading && leads.data == null) return <PageLoader />
  if (leads.error && leads.data == null) return <div className="card"><ErrorState message={leads.error} onRetry={leads.reload} /></div>
  const selected = entries.find((e) => String(e.lead.id) === id && e.application)
  if (selected) return <SubscriptionApplicationDetails lead={selected.lead} application={selected.application} onBack={onBack} />
  return (
    <div className="card">
      <EmptyState topic="search" title="الطلب غير موجود" hint="الطلب المطلوب مش ضمن طلبات الاشتراك الحالية."
        action={<button type="button" onClick={onBack} className="btn-soft">رجوع إلى طلبات التواصل</button>} />
    </div>
  )
}

export default function Leads() {
  const leads = useResource('/leads')
  // Subscription applications are leads whose message carries the Contact plan summary, read off this same list.
  const entries = useMemo(() => (leads.data || []).map(toEntry), [leads.data])
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('application')
  const columns = useMemo(() => {
    const byLead = new Map(entries.map((e) => [e.lead, e.application]))
    return [...LEAD_COLUMNS, leadApplicationColumn({ applicationOf: (l) => byLead.get(l) ?? null, onOpen: (l) => setParams({ application: String(l.id) }) })]
  }, [entries, setParams])
  const hasLeads = leads.data?.length > 0
  const rows = leads.data && filterEntries(entries, filters).map((e) => e.lead)

  return (
    <div className="space-y-4">
      <PageHero />
      {selectedId ? <ApplicationView leads={leads} entries={entries} id={selectedId} onBack={() => setParams({})} /> : (
        <>
          {hasLeads && <ApplicationsToolbar entries={entries} filters={filters} onChange={setFilters} />}
          {leads.data && <p className="tabular text-sm text-ink-600">{fmtNum(leads.data.length)} طلب تواصل من صفحة «تواصل معنا» العامة</p>}
          <DataTable caption="طلبات التواصل" columns={columns} rows={rows} loading={leads.loading}
            error={leads.error} onRetry={leads.reload} topic={hasLeads ? 'search' : 'messages'}
            empty={hasLeads ? NO_MATCHES : NO_LEADS} />
        </>
      )}
    </div>
  )
}
