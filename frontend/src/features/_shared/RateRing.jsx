import { ProgressRing } from '../../components/ui'

/** A rate as a ring; while nothing is recorded yet, a dashed ring that says so instead of a made-up 0٪. */
export default function RateRing({ value, color, size = 88 }) {
  if (value != null) return <ProgressRing value={value} size={size} color={color} />
  return (
    <span style={{ width: size, height: size }} className="grid place-items-center rounded-full border-2 border-dashed border-ink-300 px-2 text-center text-[11px] font-semibold leading-snug text-ink-600">
      لسه مفيش بيانات
    </span>
  )
}
