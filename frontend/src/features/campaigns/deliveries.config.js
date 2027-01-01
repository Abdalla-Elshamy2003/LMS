const STATUS = {
  QUEUED: { label: 'في الانتظار', tone: 'warning' },
  SENDING: { label: 'بتتبعت دلوقتي', tone: 'brand' },
  SENT: { label: 'اتبعتت', tone: 'success' },
  FAILED: { label: 'فشلت', tone: 'danger' },
  SKIPPED: { label: 'ما اتبعتتش', tone: 'neutral' },
}
const REASON = {
  NO_ADDRESS: 'مفيش رقم أو إيميل مسجّل للمستلم',
  CHANNEL_OFF: 'القناة مش متفعّلة على المنصة',
  REFUSED: 'مزوّد الخدمة رفض الرسالة',
  INTERRUPTED: 'الإرسال اتقطع قبل ما يتأكد',
}
export const deliveryStatus = (key) => STATUS[key] || { label: key, tone: 'neutral' }
export const deliveryReason = (key) => REASON[key] || key

export const DELIVERY_FILTERS = [
  { value: '', label: 'الكل' },
  { value: 'SENT', label: 'اتبعتت' },
  { value: 'QUEUED', label: 'في الانتظار' },
  { value: 'FAILED', label: 'فشلت' },
  { value: 'SKIPPED', label: 'ما اتبعتتش' },
]

/** «اتبعتت ١٢ · فشلت ٢» from a campaign's { STATUS: n }, or '' when nothing left the platform. */
export const deliverySummary = (counts = {}) =>
  Object.keys(STATUS).filter((key) => counts[key] > 0).map((key) => `${STATUS[key].label} ${counts[key].toLocaleString('ar-EG')}`).join(' · ')
