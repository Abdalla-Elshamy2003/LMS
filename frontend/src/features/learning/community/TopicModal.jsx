import { useState } from 'react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { ErrorState, Modal, SkeletonList } from '../../../components/ui'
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
    <Modal open onClose={onClose} title={data ? data.topic.title : 'جاري التحميل...'} wide>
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
            ? <p className="py-4 text-center text-sm text-ink-500">لا توجد ردود بعد. كن أول من يرد.</p>
            : (
              <ul className="max-h-[320px] space-y-3 overflow-y-auto pe-1">
                {data.replies.map((r) => (
                  <MessageBubble key={r.id} mine={r.authorUserId === userId} author={r.authorName} at={r.createdAt}>{r.body}</MessageBubble>
                ))}
              </ul>
            )}

          <FormError>{send.error || like.error}</FormError>
          <div className="border-t border-ink-200 pt-4">
            <ReplyBox value={reply} onChange={setReply} onSend={() => { if (reply.trim()) send.run() }} pending={send.pending} />
          </div>
        </div>
      )}
    </Modal>
  )
}
