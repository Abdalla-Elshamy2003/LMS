import { useRef, useState } from 'react'
import { CheckCircle2, Clock3, MessageSquareText, Plus, ShieldCheck } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { fmtNum } from '../lib/format'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, ErrorState, Resource, Skeleton, SkeletonList, StatTile } from '../components/ui'
import { Pagination } from '../features/_shared'
import { FilterChips, FormError } from '../features/learning/thread/Thread'
import CaseList from '../features/learning/support/CaseList'
import CaseThread from '../features/learning/support/CaseThread'
import CreateCaseModal from '../features/learning/support/CreateCaseModal'
import { CASE_FILTERS, CREATORS, HANDLERS, caseTotals } from '../features/learning/support/support.config'
import PageHero from '../components/shell/PageHero'

const EMPTY_CONTEXT = { students: [], courses: [] }
const PAGE_SIZE = 20
const ALL = 'ALL'
const always = (value) => () => value

function SupportSkeleton() {
  return (
    <div className="space-y-6">
      <SkeletonList rows={3} className="h-20" />
    </div>
  )
}

/** The open request, loaded on its own: the list only carries headlines. */
function SelectedCase({ id, userId, canHandle, draft, onDraft, onChanged }) {
  const thread = useResource(`/support/${id}`)
  // Every change returns the whole case, so the conversation updates without loading again.
  const onSuccess = (updated) => { thread.setData(updated); onChanged() }
  const send = useAction((message) => api.post(`/support/${id}/messages`, { message }), {
    onSuccess: (updated) => { onDraft(''); onSuccess(updated) },
  })
  const changeStatus = useAction((status) => api.put(`/support/${id}/status`, { status }), { onSuccess })
  if (!thread.data) {
    return thread.error
      ? <div className="card"><ErrorState message={thread.error} onRetry={thread.reload} /></div>
      : <div role="status" aria-label="جارٍ تحميل الطلب"><Skeleton className="h-[560px] w-full" /></div>
  }
  return (
    <CaseThread item={thread.data} userId={userId} canHandle={canHandle} pending={send.pending || changeStatus.pending}
      error={send.error || changeStatus.error} reply={draft} onReplyChange={onDraft}
      onSend={() => { if (draft.trim()) send.run(draft.trim()) }} onStatus={changeStatus.run} />
  )
}

export default function SupportCenter() {
  const { user } = useAuth()
  const canCreate = CREATORS.includes(user.role)
  const canHandle = HANDLERS.includes(user.role)
  const [filter, setFilter] = useState(ALL)
  const [page, setPage] = useState(0)
  const cases = useResource('/support', { params: { page, size: PAGE_SIZE, ...(filter === ALL ? {} : { status: filter }) } })
  const context = useResource(canCreate ? '/support/context' : null, { initial: EMPTY_CONTEXT })
  const [selectedId, setSelectedId] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  // One unsent reply per request, so a draft never follows the reader into another conversation.
  const [drafts, setDrafts] = useState({})
  const threadRef = useRef(null)

  const show = (nextFilter, nextPage) => { setFilter(nextFilter); setPage(nextPage); setSelectedId(null) }
  const select = (id) => {
    setSelectedId(id)
    // On a phone the conversation sits under the list.
    if (window.matchMedia('(max-width: 1023px)').matches) threadRef.current?.scrollIntoView({ block: 'start' })
  }
  const newCase = <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={17} aria-hidden="true" /> طلب جديد</button>

  return (
    <div className="space-y-6">
      <PageHero title="اسأل، تابع، ووصل للحل من محادثة واحدة."
        description="تواصل مباشر مع مدرس المادة أو الإدارة، مع رقم طلب وحالة واضحة وسجل كامل للردود والإشعارات."
        actions={canCreate && newCase} />
      <Resource resource={cases} skeleton={<SupportSkeleton />}>
        {(data) => {
          const totals = caseTotals(data.counts)
          const openId = selectedId ?? data.content[0]?.id
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile icon={MessageSquareText} tone="brand" label="كل الطلبات" value={totals.all} />
                <StatTile icon={Clock3} tone="sun" label="تحتاج متابعة" value={totals.open} />
                <StatTile icon={CheckCircle2} tone="success" label="تم حلها" value={totals.done} />
                <StatTile icon={ShieldCheck} tone="grape" label="قناة موثّقة" format={always(<bdi dir="ltr">24/7</bdi>)} hint="كل رد محفوظ ومؤرشف" />
              </div>

              <FilterChips label="تصفية الطلبات" options={CASE_FILTERS} value={filter} onChange={(value) => show(value, 0)} />
              <FormError>{context.error}</FormError>

              {!openId ? (
                <div className="card">
                  <EmptyState topic="messages" title="لا توجد طلبات في هذا القسم"
                    hint={canCreate ? 'ابدأ طلباً جديداً وسيظهر مسار المتابعة هنا.' : 'ستظهر طلبات الطلاب وأولياء الأمور هنا.'}
                    action={canCreate && newCase} />
                </div>
              ) : (
                <div className="grid items-start gap-5 lg:grid-cols-[340px_1fr]">
                  <div className="min-w-0 space-y-3">
                    <CaseList cases={data.content} selectedId={openId} onSelect={select} staff={canHandle} />
                    {data.totalPages > 1 && (
                      <Pagination page={data.page} totalPages={data.totalPages} onChange={(next) => show(filter, next)} summary={`${fmtNum(data.totalElements)} طلب`} />
                    )}
                  </div>
                  <div ref={threadRef} className="min-w-0 scroll-mt-24">
                    <SelectedCase key={openId} id={openId} userId={user.id} canHandle={canHandle} draft={drafts[openId] || ''}
                      onDraft={(text) => setDrafts((d) => ({ ...d, [openId]: text }))} onChanged={() => { setSelectedId(openId); cases.reload() }} />
                  </div>
                </div>
              )}
            </div>
          )
        }}
      </Resource>
      {createOpen && (
        <CreateCaseModal context={context.data || EMPTY_CONTEXT} role={user.role} onClose={() => setCreateOpen(false)}
          onSaved={(created) => { setCreateOpen(false); show(ALL, 0); setSelectedId(created.id); cases.reload() }} />
      )}
    </div>
  )
}
