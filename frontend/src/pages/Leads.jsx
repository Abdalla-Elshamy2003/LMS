import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Inbox, Mail, Phone, SearchX } from 'lucide-react'
import api from '../lib/api'
import { PageLoader, EmptyState, stagger, fadeUp } from '../components/ui'
import { fmtDateTime } from '../lib/format'
import ApplicationsToolbar from '../features/platform-subscriptions/components/ApplicationsToolbar'
import ApplicationChips from '../features/platform-subscriptions/components/ApplicationChips'
import SubscriptionApplicationDetails from '../features/platform-subscriptions/components/SubscriptionApplicationDetails'
import { DEFAULT_FILTERS, filterEntries, toEntry } from '../features/platform-subscriptions/applications'

export default function Leads() {
  const [leads, setLeads] = useState(null)
  // A failed load shows an error with a retry, instead of a loader that never ends.
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    api.get('/leads').then((r) => setLeads(r.data)).catch(() => setFailed(true))
  }, [])
  useEffect(() => { load() }, [load])

  // Subscription applications are read off the same list (a lead whose message carries the Contact plan summary),
  // so there is no second request. The details view lives on this route as ?application=<id>.
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [params, setParams] = useSearchParams()
  const entries = useMemo(() => (leads || []).map(toEntry), [leads])
  if (failed) {
    return (
      <div role="alert" className="card p-6 text-center">
        <p className="font-bold text-ink-700">تعذّر تحميل طلبات التواصل حالياً.</p>
        <button type="button" onClick={load} className="btn-soft mt-4">إعادة المحاولة</button>
      </div>
    )
  }
  if (!leads) return <PageLoader />

  const selectedId = params.get('application')
  const closeApplication = () => setParams({})
  if (selectedId) {
    const selected = entries.find((e) => String(e.lead.id) === selectedId && e.application)
    if (selected) return <SubscriptionApplicationDetails lead={selected.lead} application={selected.application} onBack={closeApplication} />
    return (
      <div className="card">
        <EmptyState icon={SearchX} title="الطلب غير موجود" hint="الطلب المطلوب مش ضمن طلبات الاشتراك الحالية." />
        <div className="pb-6 text-center"><button type="button" onClick={closeApplication} className="btn-soft">رجوع إلى طلبات التواصل</button></div>
      </div>
    )
  }
  const visible = filterEntries(entries, filters)

  return (
    <div className="space-y-5">
      {leads.length > 0 && <ApplicationsToolbar entries={entries} filters={filters} onChange={setFilters} />}
      <p className="text-sm text-ink-400">{leads.length} طلب تواصل من صفحة "تواصل معنا" العامة</p>
      {leads.length === 0 ? (
        <div className="card"><EmptyState icon={Inbox} title="لا توجد طلبات تواصل بعد" /></div>
      ) : visible.length === 0 ? (
        <div className="card"><EmptyState icon={SearchX} title="لا توجد نتائج مطابقة" hint="جرّب تغيير البحث أو الفلاتر." /></div>
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
          {visible.map(({ lead: l, application }) => (
            <motion.div variants={fadeUp} key={l.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-extrabold text-ink-800">{l.fullName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-400">
                    <span className="flex items-center gap-1"><Mail size={12} /> {l.email}</span>
                    {l.phone && <span className="flex items-center gap-1"><Phone size={12} /> {l.phone}</span>}
                  </div>
                </div>
                <span className="text-xs text-ink-400">{fmtDateTime(l.createdAt)}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {l.institutionType && <span className="chip bg-brand-50 text-brand-700">{l.institutionType}</span>}
                {l.expectedStudents && <span className="chip bg-ink-100 text-ink-600">{l.expectedStudents} طالب متوقع</span>}
              </div>
              {l.message && <p className="mt-3 rounded-2xl bg-ink-50 p-3 text-sm text-ink-600">{l.message}</p>}
              {application && <ApplicationChips lead={l} application={application} onOpen={() => setParams({ application: String(l.id) })} />}
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  )
}
