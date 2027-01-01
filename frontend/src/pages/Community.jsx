import { useState } from 'react'
import { Plus } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, Resource, SkeletonList } from '../components/ui'
import { FilterChips, FormError } from '../features/learning/thread/Thread'
import TopicCard from '../features/learning/community/TopicCard'
import TopicModal from '../features/learning/community/TopicModal'
import CreateTopicModal from '../features/learning/community/CreateTopicModal'
import PageHero from '../components/shell/PageHero'

const ALL_TOPICS = { value: '', label: 'كل المواضيع' }

export default function Community() {
  const { user } = useAuth()
  const [courseFilter, setCourseFilter] = useState('')
  const [openId, setOpenId] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const topics = useResource('/forum/topics', { params: courseFilter ? { courseId: courseFilter } : {} })
  const courses = useResource('/courses', { initial: [] })
  const courseList = courses.data || []
  const like = useAction((id) => api.post(`/forum/topics/${id}/like`), {
    onSuccess: (updated, id) => topics.setData((prev) => prev.map((t) => (t.id === id ? updated : t))),
  })
  const newTopicButton = (className) => (
    <button type="button" onClick={() => setCreateOpen(true)} className={className}><Plus size={17} aria-hidden="true" /> موضوع جديد</button>
  )

  return (
    <div className="space-y-6">
      <PageHero title="اسأل، ناقش، وشارك زملاءك في التعلّم"
        description="منتدى مفتوح لكل الطلاب والمدرسين. اطرح سؤالاً عاماً أو دردش داخل مادة معينة."
        actions={newTopicButton('btn-primary')} />

      <FilterChips label="تصفية حسب المادة" value={courseFilter} onChange={setCourseFilter}
        options={[ALL_TOPICS, ...courseList.map((c) => ({ value: String(c.id), label: c.title }))]} />
      <FormError>{like.error}</FormError>

      <Resource resource={topics} skeleton={<SkeletonList rows={4} className="h-28" />}
        empty={<div className="card"><EmptyState topic="messages" title="لا توجد مواضيع بعد" hint="ابدأ أول نقاش في هذا القسم." action={newTopicButton('btn-primary')} /></div>}>
        {(list) => (
          <ul className="space-y-3">
            {list.map((t) => <TopicCard key={t.id} topic={t} onOpen={() => setOpenId(t.id)} onLike={() => like.run(t.id)} />)}
          </ul>
        )}
      </Resource>

      {openId && <TopicModal id={openId} userId={user.id} role={user.role} onClose={() => setOpenId(null)} onChanged={topics.reload} onDeleted={() => { setOpenId(null); topics.reload() }} />}
      {createOpen && (
        <CreateTopicModal courses={courseList} onClose={() => setCreateOpen(false)}
          onSaved={(t) => { setCreateOpen(false); topics.reload(); setOpenId(t.id) }} />
      )}
    </div>
  )
}
