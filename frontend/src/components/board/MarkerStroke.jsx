import { useLayoutEffect, useState } from 'react'
import { useInViewOnce } from '../../hooks/useInViewOnce'
import { palette } from '../../theme/tokens'

/**
 * Hand-drawn marker strokes. Each draws once, in writing order,
 * the first time it scrolls into view. Purely decorative: always aria-hidden.
 */
const INK = { blue: palette.brand[600], mint: palette.mint[400], grape: palette.grape[500], sun: palette.sun[400], white: '#fff' }

const SHAPES = {
  // Loops slightly past its start, like a real circled word.
  circle: { viewBox: '0 0 300 110', d: 'M152 9C82 5 12 22 8 55c-4 34 62 49 142 48 80-1 146-16 143-50C290 20 214 8 128 12' },
  underline: { viewBox: '0 0 300 22', d: 'M5 13c46-7 96-9 146-6 48 3 96 2 144-4' },
  scribble: { viewBox: '0 0 300 30', d: 'M4 20C40 6 60 26 96 14s52-10 88 2 60 8 112-8' },
  arrow: { viewBox: '0 0 220 150', d: 'M210 8C196 86 128 138 22 126M22 126l34-18M22 126l30 22' },
  // A long swoop with a small head, drawn at its rendered size (480x220) for a right-to-left page: tail top-left, head bottom-right.
  pointer: { viewBox: '0 0 480 220', d: 'M116 48C130 130 230 200 340 198c60-1 100-18 126-44M450 158l16-4-4 16' },
  tick: { viewBox: '0 0 40 40', d: 'M6 22l10 10L34 8' },
}

/**
 * The stroke keeps its marker width however the SVG is stretched (non-scaling-stroke), which means dashes are
 * measured in screen pixels. So the drawn length is measured on screen too, once the stroke is laid out.
 */
function useScreenLength(svgRef, viewBox) {
  const [length, setLength] = useState(0)
  useLayoutEffect(() => {
    const svg = svgRef.current
    const path = svg?.querySelector('path')
    if (!path) return
    const measure = () => {
      const [, , vbW, vbH] = viewBox.split(' ').map(Number)
      const box = svg.getBoundingClientRect()
      setLength(Math.ceil(path.getTotalLength() * Math.max(box.width / vbW, box.height / vbH) * 1.05))
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(svg)
    return () => observer?.disconnect()
  }, [svgRef, viewBox])
  return length
}

export default function MarkerStroke({ shape = 'underline', ink = 'mint', width = 6, delay = 0, duration = 800, className = '', flip = false }) {
  const [ref, seen] = useInViewOnce()
  const { viewBox, d } = SHAPES[shape] || SHAPES.underline
  const length = useScreenLength(ref, viewBox)
  return (
    <svg ref={ref} viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false"
      className={`pointer-events-none overflow-visible ${className}`} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d={d} stroke={INK[ink] || ink} strokeWidth={width} vectorEffect="non-scaling-stroke"
        className={`marker-stroke ${seen && length ? 'is-drawn' : ''}`}
        style={{ '--len': length || 4000, '--draw-delay': `${delay}ms`, '--draw-ms': `${duration}ms` }} />
    </svg>
  )
}

/** Wraps a word or phrase and circles it. */
export function Circled({ children, ink = 'mint', delay = 300, className = '' }) {
  return (
    <span className={`relative inline-block whitespace-nowrap ${className}`}>
      <span className="relative z-10">{children}</span>
      <MarkerStroke shape="circle" ink={ink} delay={delay} duration={900} className="absolute -inset-x-[7%] -inset-y-[14%] h-[128%] w-[114%]" />
    </span>
  )
}

/** Wraps a word or phrase and underlines it. */
export function Underlined({ children, ink = 'sun', delay = 200, className = '' }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <span className="relative z-10">{children}</span>
      <MarkerStroke shape="underline" ink={ink} delay={delay} className="absolute inset-x-0 -bottom-[0.18em] h-[0.3em] w-full" />
    </span>
  )
}
