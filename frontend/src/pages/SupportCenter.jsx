import { useState } from 'react'
import { CheckCircle2, Clock3, MessageSquareText, Plus, ShieldCheck } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, Resource, SkeletonList, StatTile } from '../components/ui'
import { FilterChips, FormError } from '../features/learning/thread/Thread'
import CaseList from '../features/learning/support/CaseList'
import CaseThread from '../features/learning/support/CaseThread'
import CreateCaseModal from '../features/learning/support/CreateCaseModal'
import { CASE_FILTERS, CREATORS, HANDLERS, isDone } from '../features/learning/support/support.config'
import PageHero from '../components/shell/PageHero'

const EMPTY_CONTEXT = { students: [], courses: [] }
const always = (value) => () => value

function SupportSkeleton() {
  return (
    <div className="space-y-6">
      <SkeletonList rows={3} className="h-20" />
    </div>
  )
}

export default function SupportCenter() {
  const { user } = useAuth()
  const canCreate = CREATORS.includes(user.role)
  const canHandle = HANDLERS.includes(user.role)
  const cases = useResource('/support')
  const context = useResource('/support/context', { initial: EMPTY_CONTEXT })
  const [selectedId, setSelectedId] = useState(null)
  const [filter, setFilter] = useState('ALL')
  const [createOpen, setCreateOpen] = useState(false)
  const [reply, setReply] = useState('')

  const sendReply = useAction((id) => api.post(`/support/${id}/messages`, { message: reply }), {
    onSuccess: () => { setReply(''); cases.reload() },
  })
  const changeStatus = useAction((id, status) => api.put(`/support/${id}/status`, { status }), { onSuccess: () => cases.reload() })
  const pending = sendReply.pending || changeStatus.pending

  return (
    <div className="space-y-6">
      <PageHero title="اسأل، تابع، ووصل للحل من محادثة واحدة."
        description="تواصل مباشر مع مدرس المادة أو الإدارة، مع رقم طلب وحالة واضحة وسجل كامل للردود والإشعارات."
        actions={canCreate && (
          <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
            <Plus size={17} aria-hidden="true" /> طلب جديد
          </button>
        )} />
      <Resource resource={cases} skeleton={<SupportSkeleton />}>
        {(all) => {
          const filtered = all.filter((c) => filter === 'ALL' || c.status === filter)
          const selected = all.find((c) => c.id === selectedId) || filtered[0]
          return (
            <div className="space-y-6">

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile icon={MessageSquareText} tone="brand" label="كل الطلبات" value={all.length} />
                <StatTile icon={Clock3} tone="sun" label="تحتاج متابعة" value={all.filter((c) => !isDone(c)).length} />
                <StatTile icon={CheckCircle2} tone="success" label="تم حلها" value={all.filter(isDone).length} />
                <StatTile icon={ShieldCheck} tone="grape" label="قناة موثّقة" format={always(<bdi dir="ltr">24/7</bdi>)} hint="كل رد محفوظ ومؤرشف" />
              </div>

              <FilterChips label="تصفية الطلبات" options={CASE_FILTERS} value={filter} onChange={setFilter} />
              <FormError>{sendReply.error || changeStatus.error || context.error}</FormError>

              {!filtered.length ? (
                <div className="card">
                  <EmptyState topic="messages" title="لا توجد طلبات في هذا القسم"
                    hint={canCreate ? 'ابدأ طلباً جديداً وسيظهر مسار المتابعة هنا.' : 'ستظهر طلبات الطلاب وأولياء الأمور هنا.'}
                    action={canCreate && <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={16} aria-hidden="true" /> طلب جديد</button>} />
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
                  <CaseList cases={filtered} selectedId={selected?.id} onSelect={setSelectedId} staff={canHandle} />
                  {selected && (
                    <CaseThread key={selected.id} item={selected} userId={user.id} canHandle={canHandle} pending={pending}
                      reply={reply} onReplyChange={setReply}
                      onSend={() => { if (reply.trim()) sendReply.run(selected.id) }}
                      onStatus={(status) => changeStatus.run(selected.id, status)} />
                  )}
                </div>
              )}

              {createOpen && (
                <CreateCaseModal context={context.data || EMPTY_CONTEXT} role={user.role} onClose={() => setCreateOpen(false)}
                  onSaved={async (created) => { setCreateOpen(false); await cases.reload(); setSelectedId(created.id) }} />
              )}
            </div>
          )
        }}
      </Resource>
    </div>
  )
}
