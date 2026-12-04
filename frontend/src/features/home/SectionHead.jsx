const TONES = { light: ['text-ink-900', 'text-ink-600'], ink: ['text-white', 'text-brand-100'] }

/** A section's heading and its one line of context. The heading stands alone: no label above it. */
export default function SectionHead({ title, children, tone = 'light', className = '' }) {
  const [head, lead] = TONES[tone] || TONES.light
  return (
    <div className={`max-w-2xl ${className}`}>
      <h2 className={`font-display text-[2rem] font-extrabold leading-[1.25] sm:text-[2.75rem] ${head}`}>{title}</h2>
      {children && <p className={`mt-4 text-base leading-8 sm:text-lg sm:leading-8 ${lead}`}>{children}</p>}
    </div>
  )
}
