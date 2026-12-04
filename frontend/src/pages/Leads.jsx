import { useResource } from '../hooks/useResource'
import { fmtNum } from '../lib/format'
import { DataTable } from '../features/_shared'
import { LEAD_COLUMNS } from '../features/ops/leadColumns'
import PageHero from '../components/shell/PageHero'

export default function Leads() {
  const leads = useResource('/leads')
  return (
    <div className="space-y-4">
      <PageHero />
      {leads.data && <p className="tabular text-sm text-ink-600">{fmtNum(leads.data.length)} طلب تواصل من صفحة «تواصل معنا» العامة</p>}
      <DataTable caption="طلبات التواصل" columns={LEAD_COLUMNS} rows={leads.data} loading={leads.loading}
        error={leads.error} onRetry={leads.reload} topic="messages"
        empty={{ title: 'لا توجد طلبات تواصل بعد', hint: 'أي طلب يُرسل من صفحة «تواصل معنا» العامة يظهر هنا.' }} />
    </div>
  )
}
