import { initials } from '../../lib/format'

export function Badge({ children, className = '' }) {
  return <span className={`chip border ${className}`}>{children}</span>
}

const TONES = {
  neutral: 'bg-ink-100 text-ink-700',
  brand: 'bg-brand-50 text-brand-800',
  mint: 'bg-mint-50 text-mint-800',
  grape: 'bg-grape-50 text-grape-800',
  sun: 'bg-sun-50 text-sun-800',
  success: 'bg-emerald-50 text-emerald-800',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-rose-50 text-rose-800',
}

/** A status pill. The label always carries the meaning; colour only reinforces it. */
export function Tag({ tone = 'neutral', icon: Icon, children, className = '' }) {
  return <span className={`chip ${TONES[tone] || TONES.neutral} ${className}`}>{Icon && <Icon size={13} aria-hidden="true" />}{children}</span>
}

export function Avatar({ name, src, size = 40, color = 'bg-brand-600', className = '' }) {
  const box = { width: size, height: size, fontSize: size * 0.36 }
  if (src) return <img src={src} alt="" loading="lazy" decoding="async" className={`shrink-0 rounded-full object-cover ${className}`} style={box} />
  return (
    <span aria-hidden="true" style={box}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-white ${color} ${className}`}>
      {initials(name)}
    </span>
  )
}
