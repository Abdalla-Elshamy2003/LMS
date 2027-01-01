import { useEffect, useState } from 'react'
import { Bell, CheckCheck, ChevronDown } from 'lucide-react'
import api from '../lib/api'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, Resource, SkeletonList, Tag } from '../components/ui'
import { Notice, PendingButton } from '../features/_shared'
import PageHero from '../components/shell/PageHero'
import { fmtNum, timeAgo } from '../lib/format'

const PAGE_SIZE = 20
const FIRST_PAGE = { page: 0, size: PAGE_SIZE }
const tellBell = () => window.dispatchEvent(new Event('droos:inbox-read'))
const markRead = (n) => (n.status === 'READ' ? n : { ...n, status: 'READ' })

function NotificationRow({ item: n, onRead }) {
  const unread = n.status !== 'READ'
  return (
    <li>
      <button type="button" onClick={() => onRead(n)} aria-label={unread ? `${n.title} (غير مقروء، اضغط للتعليم كمقروء)` : undefined}
        className={`card flex w-full items-start gap-3 p-4 text-start transition sm:gap-4 ${unread ? 'border-brand-300 bg-brand-50/40' : ''}`}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Bell size={19} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`text-sm ${unread ? 'font-bold text-ink-900' : 'font-semibold text-ink-700'}`}>{n.title}</span>
            {unread && <Tag tone="brand">جديد</Tag>}
            <span className="ms-auto text-xs text-ink-500">{timeAgo(n.createdAt)}</span>
          </span>
          <span className="mt-0.5 block text-sm text-ink-600">{n.body}</span>
        </span>
      </button>
    </li>
  )
}

/** The inbox, newest first. Older pages are added under the ones already on screen. */
export default function Notifications() {
  const inbox = useResource('/notifications', { params: FIRST_PAGE })
  const [nextPage, setNextPage] = useState(1)
  useEffect(() => { if (inbox.loading) setNextPage(1) }, [inbox.loading])
  const markAll = (data) => ({ ...data, content: data.content.map(markRead) })

  const older = useAction((page) => api.get('/notifications', { params: { page, size: PAGE_SIZE } }), {
    onSuccess: (data, page) => {
      setNextPage(page + 1)
      // Something new may have arrived since the first page, which moves rows onto the next one.
      inbox.setData((current) => {
        const seen = new Set(current.content.map((n) => n.id))
        return { ...data, content: [...current.content, ...data.content.filter((n) => !seen.has(n.id))] }
      })
    },
  })
  const readAll = useAction(() => api.post('/notifications/read-all'), { onSuccess: () => { inbox.setData(markAll); tellBell() } })
  const readOne = useAction((id) => api.post(`/notifications/${id}/read`), {
    onSuccess: (_, id) => {
      inbox.setData((data) => ({ ...data, content: data.content.map((n) => (n.id === id ? markRead(n) : n)) }))
      tellBell()
    },
  })
  const read = (n) => { if (n.status !== 'READ') readOne.run(n.id) }
  const empty = !inbox.data || inbox.data.content.length === 0

  return (
    <div className="space-y-4">
      <PageHero actions={(
        <PendingButton type="button" onClick={readAll.run} pending={readAll.pending} disabled={empty} icon={CheckCheck} className="btn-soft">تعليم الكل كمقروء</PendingButton>
      )} />
      <Resource resource={inbox} skeleton={<SkeletonList rows={5} className="h-24" />}>
        {(data) => (
          <div className="space-y-4">
            <Notice tone="danger">{readAll.error || readOne.error}</Notice>
            {data.content.length === 0 ? (
              <div className="card"><EmptyState topic="messages" title="لا توجد إشعارات" hint="تنبيهات الحصص والواجبات والمدفوعات هتظهر هنا أول ما توصل." /></div>
            ) : (
              <>
                <p className="tabular text-sm text-ink-600" aria-live="polite">ظاهر {fmtNum(data.content.length)} من {fmtNum(data.totalElements)} إشعار</p>
                <ul className="space-y-2.5">{data.content.map((n) => <NotificationRow key={n.id} item={n} onRead={read} />)}</ul>
                <Notice tone="danger">{older.error}</Notice>
                {nextPage < data.totalPages && (
                  <div className="text-center">
                    <PendingButton type="button" onClick={() => older.run(nextPage)} pending={older.pending} icon={ChevronDown} className="btn-ghost">اعرض الأقدم</PendingButton>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Resource>
    </div>
  )
}
