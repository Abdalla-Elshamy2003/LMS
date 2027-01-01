import { useState } from 'react'
import { ArrowRight, Building2, UserRound } from 'lucide-react'
import { Avatar, ErrorState, PageLoader, Tag } from '../../../components/ui'
import { useResource } from '../../../hooks/useResource'
import { fmtDateTime } from '../../../lib/format'
import { Notice } from '../../_shared'
import { applicantType } from '../applicationFlow'
import { adminReadError, applicationStatus } from '../applications'
import { Field } from './ApplicationPrimitives'
import ApplicationPlanSummary from './ApplicationPlanSummary'
import PaymentVerificationSection from './PaymentVerificationSection'
import ApplicationReviewActions from './ApplicationReviewActions'
import ApplicationAuditHistory from './ApplicationAuditHistory'

function Applicant({ application: a }) {
  const type = applicantType(a.accountType)
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <Avatar name={a.applicantName} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold text-ink-900">{a.applicantName}</h2>
          <p className="text-sm text-ink-500">قدّم الطلب {fmtDateTime(a.submittedAt)}</p>
        </div>
        <Tag tone="brand" icon={a.accountType === 'TEACHER' ? UserRound : Building2}>{type?.label || a.accountType}</Tag>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="البريد" value={<bdi dir="ltr" className="break-all">{a.email}</bdi>} />
        <Field label="الموبايل" value={<bdi dir="ltr">{a.phone}</bdi>} />
        <Field label={type?.institution || 'اسم المؤسسة'} value={a.institutionName} />
        {a.accountType !== 'TEACHER' && <Field label="نوع المؤسسة" value={a.institutionType} />}
      </div>
      {a.message && (
        <div className="mt-4">
          <p className="text-xs text-ink-500">رسالة المتقدم</p>
          <p className="mt-1 whitespace-pre-wrap break-words rounded-xl bg-ink-50 p-3 text-sm leading-6 text-ink-700">{a.message}</p>
        </div>
      )}
    </section>
  )
}

/**
 * One application (design 08), by its internal id: the applicant and the plan snapshot, its invoice (step 1), the
 * decision (step 2) and its events. The invoice and events load on their own, so one failing
 * leaves the rest readable. `onBack` returns to the list on the same route.
 */
export default function SubscriptionApplicationDetails({ id, onBack }) {
  const { data: a, loading, error, status, reload } = useResource(`/platform/admin/applications/${id}`)
  const invoice = useResource(`/platform/admin/applications/${id}/invoice`)
  const [done, setDone] = useState('')
  const changed = (message) => { setDone(message); reload(); invoice.reload() }
  const state = a && applicationStatus(a.applicationStatus)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="btn-ghost btn-sm"><ArrowRight size={16} aria-hidden="true" /> طلبات الاشتراك</button>
        {a && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
            <bdi dir="ltr" className="break-all font-mono text-ink-600">{a.publicRef}</bdi>
            <Tag tone={state.tone}>{state.label}</Tag>
          </div>
        )}
      </div>
      <Notice tone="success">{done}</Notice>
      {!a && loading && <PageLoader />}
      {!a && error && <div className="card"><ErrorState message={adminReadError(status)} onRetry={reload} /></div>}
      {a && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <Applicant application={a} />
            <ApplicationPlanSummary application={a} />
            <PaymentVerificationSection application={a} invoice={invoice} onChanged={changed} />
            <ApplicationReviewActions application={a} onChanged={changed} />
          </div>
          <div><ApplicationAuditHistory key={a.applicationStatus} applicationId={a.id} /></div>
        </div>
      )}
    </div>
  )
}
