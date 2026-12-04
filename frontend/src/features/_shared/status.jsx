import { Tag } from '../../components/ui'
import { ACADEMIC_STATUS, INVOICE_STATUS, STUDENT_STATUS } from '../../lib/format'

const moneyFormat = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 })

/** An amount in Egyptian pounds. The digits are isolated so they never reorder inside Arabic text. */
export function Money({ value, className = '' }) {
  return <span className={`tabular whitespace-nowrap ${className}`}><bdi dir="ltr">{moneyFormat.format(Number(value ?? 0))}</bdi> ج.م</span>
}

/** Tag tone for each status code; the labels stay in lib/format. */
export const ACADEMIC_TONE = { EXCELLENT: 'success', GOOD: 'brand', AVERAGE: 'warning', NEEDS_ATTENTION: 'warning', AT_RISK: 'danger' }
export const STUDENT_TONE = { ACTIVE: 'success', SUSPENDED: 'danger', GRADUATED: 'brand', TRIAL: 'warning', PENDING_PAYMENT: 'warning' }
export const INVOICE_TONE = { PENDING: 'danger', PARTIAL: 'warning', PAID: 'success' }

const KINDS = {
  academic: { labels: ACADEMIC_STATUS, tones: ACADEMIC_TONE },
  student: { labels: STUDENT_STATUS, tones: STUDENT_TONE },
  invoice: { labels: INVOICE_STATUS, tones: INVOICE_TONE },
}

/** A status as a labelled Tag. `kind`: academic | student | invoice. Unknown codes show the code itself. */
export function StatusTag({ kind, value }) {
  const { labels, tones } = KINDS[kind]
  if (!value) return <span className="text-ink-400">—</span>
  return <Tag tone={tones[value] || 'neutral'}>{labels[value]?.label || value}</Tag>
}
