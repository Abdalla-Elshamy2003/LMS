import { Eye, Layers, Users } from 'lucide-react'
import { ApplicationStatusBadge, PaymentEvidenceBadge, StatusChip } from './ApplicationPrimitives'
import { SOURCE_LABEL, UNAVAILABLE, applicationRef } from '../applications'

/**
 * The extra row an application card gets under the lead's existing chips: plan, expected teachers, payment
 * evidence and review status, plus the way into the details view. Inquiry cards never render this.
 */
export default function ApplicationChips({ lead, application, onOpen }) {
  const { plan, expectedTeachers, paymentState } = application
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-ink-50 pt-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink-400" title={SOURCE_LABEL}>{SOURCE_LABEL}:</span>
        <StatusChip tone="brand" icon={Layers}>{plan ? <span dir="ltr">{plan.name}</span> : `الخطة ${UNAVAILABLE}`}</StatusChip>
        <StatusChip icon={Users}>{expectedTeachers != null ? `${expectedTeachers} مدرس متوقع` : `المدرسون ${UNAVAILABLE}`}</StatusChip>
        <PaymentEvidenceBadge state={paymentState} />
        <ApplicationStatusBadge status={lead.status} />
      </div>
      <button type="button" onClick={onOpen} className="btn-soft py-2 text-sm">
        <Eye size={16} aria-hidden="true" /> عرض التفاصيل <span dir="ltr" className="text-ink-400">{applicationRef(lead)}</span>
      </button>
    </div>
  )
}
