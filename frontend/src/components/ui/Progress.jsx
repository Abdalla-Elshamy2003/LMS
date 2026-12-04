import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { palette } from '../../theme/tokens'

const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0))

/** Counts up to `value` once; with reduced motion it shows the final value straight away. */
export function CountUp({ value = 0, decimals = 0, suffix = '', duration = 900 }) {
  const reduced = useReducedMotion()
  const target = Number(value) || 0
  const [display, setDisplay] = useState(reduced ? target : 0)
  const frame = useRef()
  useEffect(() => {
    if (reduced) { setDisplay(target); return }
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      setDisplay(target * (1 - Math.pow(1 - t, 3)))
      if (t < 1) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [target, duration, reduced])
  return <span className="tabular">{display.toLocaleString('ar-EG', { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}{suffix}</span>
}

export function ProgressRing({ value = 0, size = 96, stroke = 9, color = palette.brand[600], track = palette.ink[100], label }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = clamp(value)
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}
      role="img" aria-label={`${label ? `${label}: ` : ''}${Math.round(pct)}٪`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (pct / 100) * c }}
          transition={{ duration: 0.9, ease: 'easeOut' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-display text-xl font-extrabold text-ink-900"><CountUp value={pct} suffix="٪" /></span>
        {label && <span className="text-[11px] font-semibold text-ink-500">{label}</span>}
      </div>
    </div>
  )
}

export function ProgressBar({ value = 0, color = 'bg-brand-600', className = '', label }) {
  const pct = clamp(value)
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-ink-100 ${className}`}
      role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
      <motion.div className={`h-full rounded-full ${color}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  )
}
