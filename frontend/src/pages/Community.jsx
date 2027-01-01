import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, Resource, SkeletonList } from '../components/ui'
import { CourseSelect, Notice, Pagination, useDebounced } from '../features/_shared'
import TopicCard from '../features/learning/community/TopicCard'
import TopicModal from '../features/learning/community/TopicModal'
import CreateTopicModal from '../features/learning/community/CreateTopicModal'
import PageHero from '../components/shell/PageHero'

export default function Community() {
  const { user } = useAuth()
  const [courseId, setCourseId] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const q = useDebounced(query.trim())
  const topics = useResource('/forum/topics/search', { params: { page, size: 15, ...(courseId && { courseId }), ...(q && { q }) } })
  const courses = useResource('/courses', { initial: [] })
  const like = useAction((id) => api.post(`/forum/topics/${id}/like`), {
    onSuccess: (updated, id) => topics.setData((prev) => ({ ...prev, content: prev.content.map((t) => (t.id === id ? updated : t)) })),
  })
  const filtering = !!(courseId || q)
  const filter = (set) => (value) => { set(value); setPage(0) }
  const reset = () => { setCourseId(''); setQuery(''); setPage(0) }
  const turn = (next) => { setPage(next); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const newTopicButton = <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={17} aria-hidden="true" /> موضوع جديد</button>

  return (
    <div className="space-y-6">
      <PageHero title="اسأل، ناقش، وشارك زملاءك في التعلّم"
        description="اطرح سؤالاً عاماً لكل الطلاب والمدرسين، أو ناقش زملاءك جوه كورس معيّن."
        actions={newTopicButton} />

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-72">
          <Search size={15} className="absolute start-3 top-3 text-ink-500" aria-hidden="true" />
          <input type="search" aria-label="ابحث في المواضيع" className="input w-full ps-9" placeholder="ابحث في المواضيع" maxLength={120} value={query} onChange={(e) => filter(setQuery)(e.target.value)} />
        </label>
        <CourseSelect courses={courses.data} value={courseId} onChange={filter(setCourseId)} allLabel="كل المواضيع" hideLabel className="w-full sm:w-72" />
      </div>
      <Notice tone="danger">{like.error}</Notice>

      <Resource resource={topics} skeleton={<SkeletonList rows={4} className="h-28" />}>
        {({ content, totalPages, totalElements }) => content.length === 0 ? (
          <div className="card">
            {filtering
              ? <EmptyState topic="search" title="مفيش مواضيع بالبحث ده" action={<button type="button" className="btn-soft" onClick={reset}>إلغاء التصفية</button>} />
              : <EmptyState topic="messages" title="لا توجد مواضيع بعد" hint="ابدأ أول نقاش." action={newTopicButton} />}
          </div>
        ) : (
          <div className="space-y-4">
            <ul className="space-y-3">
              {content.map((t) => <TopicCard key={t.id} topic={t} onOpen={() => setOpenId(t.id)} onLike={() => like.run(t.id)} />)}
            </ul>
            {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={turn} summary={`${totalElements} موضوع`} />}
          </div>
        )}
      </Resource>

      {openId && <TopicModal id={openId} userId={user.id} role={user.role} onClose={() => setOpenId(null)} onChanged={topics.reload} onDeleted={() => { setOpenId(null); topics.reload() }} />}
      {createOpen && (
        <CreateTopicModal courses={courses.data || []} onClose={() => setCreateOpen(false)}
          onSaved={(t) => { setCreateOpen(false); setPage(0); topics.reload(); setOpenId(t.id) }} />
      )}
    </div>
  )
}
