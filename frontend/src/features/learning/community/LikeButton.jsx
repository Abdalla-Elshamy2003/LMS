import { Heart } from 'lucide-react'

/** Like toggle with its count. The pressed state is announced, not only coloured. */
export default function LikeButton({ liked, count, onToggle, suffix = '' }) {
  return (
    <button type="button" onClick={onToggle} aria-pressed={Boolean(liked)} aria-label={`إعجاب (${count})`}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition ${liked ? 'bg-rose-50 text-rose-700' : 'bg-ink-100 text-ink-700 hover:bg-rose-50 hover:text-rose-700'}`}>
      <Heart size={15} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
      <span className="tabular">{count}</span>{suffix}
    </button>
  )
}
