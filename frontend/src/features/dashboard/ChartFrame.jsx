import { ResponsiveContainer } from 'recharts'

/**
 * The one wrapper every dashboard chart sits in: a fixed-height, responsive, left-to-right plotting area
 * (recharts lays out LTR; axes are mirrored by the chart itself) announced to assistive tech as one image.
 * `summary` is the sentence a screen reader hears instead of the drawing; put the data in a list beside it.
 */
export default function ChartFrame({ summary, height = 240, children }) {
  return (
    <div dir="ltr" role="img" aria-label={summary} className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
    </div>
  )
}
