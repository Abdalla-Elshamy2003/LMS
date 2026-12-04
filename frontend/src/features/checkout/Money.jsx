const format = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(Number(n ?? 0))

/** An amount in Egyptian pounds. The figure is an isolated LTR run so it never reorders inside Arabic text. */
export default function Money({ value, className = '' }) {
  return <span className={`tabular whitespace-nowrap ${className}`}><bdi dir="ltr">{format(value)}</bdi> ج.م</span>
}
