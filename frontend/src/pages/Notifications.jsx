import { Bell, CheckCheck, Mail, MessageCircle, Send, Smartphone } from 'lucide-react'
import api from '../lib/api'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, Resource, SkeletonList, Tag } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { timeAgo } from '../lib/format'

const CHANNELS = {
  IN_APP: { icon: Bell, tile: 'bg-brand-50 text-brand-700', label: 'داخل التطبيق' },
  WHATSAPP: { icon: MessageCircle, tile: 'bg-emerald-50 text-emerald-700', label: 'واتساب' },
  SMS: { icon: Smartphone, tile: 'bg-mint-50 text-mint-700', label: 'رسالة نصية' },
  EMAIL: { icon: Mail, tile: 'bg-grape-50 text-grape-700', label: 'بريد' },
  PUSH: { icon: Send, tile: 'bg-sun-50 text-sun-700', label: 'إشعار' },
}
const PARAMS = { size: 40 }

function NotificationRow({ item: n, onRead }) {
  const channel = CHANNELS[n.channel] || CHANNELS.IN_APP
  const unread = n.status !== 'READ'
  return (
    <li>
      <button type="button" onClick={() => onRead(n)} aria-label={unread ? `${n.title} (غير مقروء، اضغط للتعليم كمقروء)` : undefined}
        className={`card flex w-full items-start gap-3 p-4 text-start transition sm:gap-4 ${unread ? 'border-brand-300 bg-brand-50/40' : ''}`}>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${channel.tile}`}><channel.icon size={19} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`text-sm ${unread ? 'font-bold text-ink-900' : 'font-semibold text-ink-700'}`}>{n.title}</span>
            {unread && <Tag tone="brand">جديد</Tag>}
            <span className="ms-auto text-xs text-ink-500">{timeAgo(n.createdAt)}</span>
          </span>
          <span className="mt-0.5 block text-sm text-ink-600">{n.body}</span>
          <Tag className="mt-2">{channel.label}{n.status === 'PENDING' ? ' · قيد الإرسال' : ''}</Tag>
        </span>
      </button>
    </li>
  )
}

export default function Notifications() {
  const inbox = useResource('/notifications', { params: PARAMS })
  const readAll = useAction(() => api.post('/notifications/read-all'), { onSuccess: () => inbox.reload() })
  const readOne = useAction((id) => api.post(`/notifications/${id}/read`), { onSuccess: () => inbox.reload() })
  const read = (n) => { if (n.status !== 'READ') readOne.run(n.id) }
  const error = readAll.error || readOne.error

  const empty = !inbox.data || inbox.data.content.length === 0

  return (
    <div className="space-y-4">
      <PageHero actions={(
        <button type="button" onClick={readAll.run} disabled={readAll.pending || empty} className="btn-soft">
          <CheckCheck size={16} aria-hidden="true" /> تعليم الكل كمقروء
        </button>
      )} />
      <Resource resource={inbox} skeleton={<SkeletonList rows={5} className="h-24" />}>
        {(data) => (
          <div className="space-y-4">
            <p className="tabular text-sm text-ink-600">{data.totalElements} إشعار</p>
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
            {data.content.length === 0 ? (
              <div className="card"><EmptyState topic="messages" title="لا توجد إشعارات" hint="تنبيهات الحصص والواجبات والمدفوعات هتظهر هنا أول ما توصل." /></div>
            ) : (
              <ul className="space-y-2.5">{data.content.map((n) => <NotificationRow key={n.id} item={n} onRead={read} />)}</ul>
            )}
          </div>
        )}
      </Resource>
    </div>
  )
}
