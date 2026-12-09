import { ArrowRight, Building2, UserRound } from 'lucide-react'
import { Avatar } from '../../../components/ui'
import { fmtDateTime } from '../../../lib/format'
import { SOURCE_LABEL, applicationRef } from '../applications'
import { ApplicationStatusBadge, Field, StatusChip } from './ApplicationPrimitives'
import ApplicationPlanSummary from './ApplicationPlanSummary'
import PaymentVerificationSection from './PaymentVerificationSection'
import ApplicationReviewActions from './ApplicationReviewActions'
import ApplicationAuditHistory from './ApplicationAuditHistory'

/**
 * One application, read from the lead the list already holds: contact and institution details, plan vs usage,
 * payment verification (step 1), approval and provisioning (step 2) and the audit history. Everything the
 * backend does not provide is shown as unavailable. `onBack` returns to the list on the same route.
 */
export default function SubscriptionApplicationDetails({ lead, application, onBack }) {
  const accountType = application.accountType
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-800">
          <ArrowRight size={16} aria-hidden="true" /> طلبات التواصل
        </button>
        <div className="flex items-center gap-2 text-xs">
          <span dir="ltr" className="font-mono text-ink-400">{applicationRef(lead)}</span>
          <ApplicationStatusBadge status={lead.status} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <section className="card p-5">
            <div className="flex items-start gap-4">
              <Avatar name={lead.fullName} size={56} />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-black text-ink-800">{lead.fullName}</h2>
                <p className="text-sm text-ink-400">قدّم الطلب {fmtDateTime(lead.createdAt)}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
              <Field label="البريد" value={lead.email} ltr />
              <Field label="الموبايل" value={lead.phone} ltr />
              <Field label="نوع المؤسسة" value={lead.institutionType} />
              <div>
                <p className="text-xs text-ink-400">الحساب المقترح <span title={SOURCE_LABEL}>({SOURCE_LABEL})</span></p>
                <p className="mt-1">
                  {accountType
                    ? <StatusChip tone="brand" icon={accountType.key === 'TEACHER' ? UserRound : Building2}>{accountType.label} · <span dir="ltr">{accountType.key}</span></StatusChip>
                    : <StatusChip>غير محدد</StatusChip>}
                </p>
              </div>
            </div>
            {lead.message && (
              <div className="mt-4">
                <p className="text-xs text-ink-400">الرسالة كما وصلت</p>
                <p className="mt-1 whitespace-pre-wrap rounded-2xl bg-ink-50 p-3 text-sm leading-6 text-ink-600">{lead.message}</p>
              </div>
            )}
          </section>

          <ApplicationPlanSummary application={application} />
          <PaymentVerificationSection application={application} />
          <ApplicationReviewActions lead={lead} />
        </div>

        <div className="space-y-4">
          <ApplicationAuditHistory lead={lead} />
        </div>
      </div>
    </div>
  )
}
