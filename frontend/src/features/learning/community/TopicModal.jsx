import { useState } from 'react'
import { MessagesSquare } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { EmptyState, ErrorState, Modal, SkeletonList } from '../../../components/ui'
import { timeAgo } from '../../../lib/format'
import { FormError, MessageBubble, ReplyBox } from '../thread/Thread'
import LikeButton from './LikeButton'

/** A discussion with its replies and the reply box. `onChanged` tells the list its counts moved. */
export default function TopicModal({ id, userId, onClose, onChanged }) {
  const detail = useResource(`/forum/topics/${id}`)
  const [reply, setReply] = useState('')
  const send = useAction(() => api.post(`/forum/topics/${id}/replies`, { body: reply }), {
    onSuccess: async () => { setReply(''); await detail.reload(); onChanged() },
  })
  const like = useAction(() => api.post(`/forum/topics/${id}/like`), {
    onSuccess: (topic) => { detail.setData((d) => ({ ...d, topic })); onChanged() },
  })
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
            <div className="mt-3"><LikeButton liked={data.topic.likedByMe} count={data.topic.likeCount} onToggle={like.run} suffix=" إعجاب" /></div>
          </div>

          {data.replies.length === 0
            ? <EmptyState compact topic="messages" title="لا توجد ردود بعد. كن أول من يرد." />
            : (
              <ul className="space-y-3">
                {data.replies.map((r) => (
                  <MessageBubble key={r.id} mine={r.authorUserId === userId} author={r.authorName} at={r.createdAt}>{r.body}</MessageBubble>
                ))}
              </ul>
            )}

          <FormError>{send.error || like.error}</FormError>
        </div>
      )}
    </Modal>
  )
}
