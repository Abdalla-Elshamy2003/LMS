import { Eye, Layers, Users } from 'lucide-react'
import { ApplicationStatusBadge, PaymentEvidenceBadge, StatusChip } from './ApplicationPrimitives'
import { SOURCE_LABEL, UNAVAILABLE, applicationRef } from '../applications'

/**
 * The application cell of a lead row: plan, expected teachers, payment evidence and review status, plus the way
 * into the details view. Inquiry rows never render this.
 */
export default function ApplicationChips({ lead, application, onOpen }) {
  const { plan, expectedTeachers, paymentState } = application
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-ink-500" title={SOURCE_LABEL}>{SOURCE_LABEL}:</span>
        <StatusChip tone="brand" icon={Layers}>{plan ? <span dir="ltr">{plan.name}</span> : `الخطة ${UNAVAILABLE}`}</StatusChip>
        <StatusChip icon={Users}>{expectedTeachers != null ? `${expectedTeachers} مدرس متوقع` : `المدرسون ${UNAVAILABLE}`}</StatusChip>
        <PaymentEvidenceBadge state={paymentState} />
        <ApplicationStatusBadge status={lead.status} />
      </div>
      <button type="button" onClick={onOpen} className="btn-soft btn-sm">
        <Eye size={14} aria-hidden="true" /> عرض التفاصيل <span dir="ltr" className="text-brand-700/80">{applicationRef(lead)}</span>
      </button>
    </div>
  )
}
