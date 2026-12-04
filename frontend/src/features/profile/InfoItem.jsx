/** One labelled fact with its icon. `ltr` isolates phones, emails and codes inside the RTL line. */
export default function InfoItem({ icon: Icon, label, value, ltr = false }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-100 text-ink-600"><Icon size={17} aria-hidden="true" /></span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-ink-500">{label}</dt>
        <dd className="truncate text-sm font-bold text-ink-900">{ltr ? <bdi dir="ltr">{value}</bdi> : value}</dd>
      </div>
    </div>
  )
}
