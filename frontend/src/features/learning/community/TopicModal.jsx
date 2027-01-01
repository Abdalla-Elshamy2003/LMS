import { Fragment, useState } from 'react'
import { MessagesSquare, Trash2 } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { EmptyState, ErrorState, Modal, SkeletonList } from '../../../components/ui'
import { timeAgo } from '../../../lib/format'
import { ConfirmDelete } from '../../course/CourseModals'
import { FormError, MessageBubble, ReplyBox } from '../thread/Thread'
import LikeButton from './LikeButton'

/** A discussion with its replies and the reply box. `onChanged` tells the list its counts moved. */
// Staff can remove anything in the forum; everyone else only what they wrote (mirrors ForumService.MODERATORS).
const MODERATORS = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT', 'CENTER_ADMIN', 'CONTENT_MANAGER']

export default function TopicModal({ id, userId, role, onClose, onChanged, onDeleted }) {
  const moderator = MODERATORS.includes(role)
  const canDelete = (authorId) => moderator || authorId === userId
  const detail = useResource(`/forum/topics/${id}`)
  const [reply, setReply] = useState('')
  const send = useAction(() => api.post(`/forum/topics/${id}/replies`, { body: reply }), {
    onSuccess: async () => { setReply(''); await detail.reload(); onChanged() },
  })
  const like = useAction(() => api.post(`/forum/topics/${id}/like`), {
    onSuccess: (topic) => { detail.setData((d) => ({ ...d, topic })); onChanged() },
  })
  // `{ replyId }` for a reply, `{}` for the whole topic.
  const [removing, setRemoving] = useState(null)
  const remove = async () => {
    await api.delete(removing.replyId ? `/forum/topics/${id}/replies/${removing.replyId}` : `/forum/topics/${id}`)
    if (!removing.replyId) return onDeleted?.()
    setRemoving(null); await detail.reload(); onChanged()
  }
  const data = detail.data

  return (
    <Modal open onClose={onClose} title={data ? data.topic.title : 'جاري التحميل...'} icon={MessagesSquare} tone="grape" wide
      footer={data && (
        <div className="w-full">
          <ReplyBox value={reply} onChange={setReply} onSend={() => { if (reply.trim()) send.run() }} pending={send.pending} />
        </div>
      )}>
      {!data && detail.loading && <SkeletonList rows={3} className="h-14" />}
      {!data && detail.error && <ErrorState message={detail.error} onRetry={detail.reload} />}
      {data && (
        <div className="space-y-4">
          <div className="rounded-xl bg-ink-50 p-4">
            <p className="text-xs text-ink-500">{data.topic.authorName} · {timeAgo(data.topic.createdAt)}{data.topic.courseTitle && ` · ${data.topic.courseTitle}`}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-800">{data.topic.body}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <LikeButton liked={data.topic.likedByMe} count={data.topic.likeCount} onToggle={like.run} suffix=" إعجاب" />
              {canDelete(data.topic.authorUserId) && (
                <button type="button" className="inline-flex min-h-[44px] items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700"
                  onClick={() => setRemoving({})}>
                  <Trash2 size={14} /> مسح الموضوع
                </button>
              )}
            </div>
          </div>

          {data.replies.length === 0
            ? <EmptyState compact topic="messages" title="لا توجد ردود بعد. كن أول من يرد." />
            : (
              <ul className="space-y-3">
                {data.replies.map((r) => (
                  <Fragment key={r.id}>
                    <MessageBubble mine={r.authorUserId === userId} author={r.authorName} at={r.createdAt}>{r.body}</MessageBubble>
                    {canDelete(r.authorUserId) && (
                      <li className={`-mt-2 flex ${r.authorUserId === userId ? 'justify-start' : 'justify-end'}`}>
                        <button type="button" aria-label={`مسح رد ${r.authorName}`}
                          className="flex min-h-[44px] items-center gap-1 text-[11px] font-bold text-ink-400 hover:text-rose-600"
                          onClick={() => setRemoving({ replyId: r.id })}>
                          <Trash2 size={12} /> مسح
                        </button>
                      </li>
                    )}
                  </Fragment>
                ))}
              </ul>
            )}

          <FormError>{send.error || like.error}</FormError>
          {removing && <ConfirmDelete title={removing.replyId ? 'مسح الرد' : 'مسح الموضوع'} onClose={() => setRemoving(null)} onConfirm={remove}
            warning={removing.replyId ? 'الرد هيتمسح من الموضوع. مش هينفع ترجّعه.' : 'الموضوع هيتمسح بكل الردود اللي عليه. مش هينفع ترجّعه.'} />}
        </div>
      )}
    </Modal>
  )
}
