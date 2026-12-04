import { MessageCircle, Pin } from 'lucide-react'
import { Tag } from '../../../components/ui'
import { timeAgo } from '../../../lib/format'
import LikeButton from './LikeButton'

/** One discussion in the list. The title opens it; liking does not. */
export default function TopicCard({ topic: t, onOpen, onLike }) {
  return (
    <li className="card flex items-start gap-3 p-4 sm:p-5">
      <div className="min-w-0 flex-1">
        {(t.pinned || t.courseTitle) && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {t.pinned && <Tag tone="warning" icon={Pin}>مثبّت</Tag>}
            {t.courseTitle && <Tag tone="brand">{t.courseTitle}</Tag>}
          </div>
        )}
        <h3 className="font-display text-base font-bold leading-snug text-ink-900">
          <button type="button" onClick={onOpen} className="text-start hover:text-brand-700">{t.title}</button>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-ink-600">{t.body}</p>
        <p className="mt-2 text-xs text-ink-500">{t.authorName} · {timeAgo(t.lastActivityAt)}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <LikeButton liked={t.likedByMe} count={t.likeCount} onToggle={onLike} />
        <button type="button" onClick={onOpen} aria-label={`${t.replyCount} رد، افتح النقاش`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-ink-700 hover:bg-ink-100">
          <MessageCircle size={15} aria-hidden="true" /><span className="tabular">{t.replyCount}</span>
        </button>
      </div>
    </li>
  )
}
