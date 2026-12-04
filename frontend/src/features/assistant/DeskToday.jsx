import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { PageHeader, Resource, Skeleton, SkeletonList } from '../../components/ui'
import { Notice } from '../_shared'
import DeskCounts from './DeskCounts'
import DeskLists from './DeskLists'

const LOADING = <div className="space-y-5"><Skeleton className="h-28 w-full" /><SkeletonList rows={3} className="h-24" /></div>

/** "مكتب اليوم": what is waiting for someone today, and the lists behind the figures. */
export default function DeskToday({ user, onTab }) {
  const desk = useResource('/assistant/desk')
  const finish = useAction((task) => api.put(`/assistant/tasks/${task.id}/status`, { status: 'DONE' }), { onSuccess: desk.reload })

  return (
    <>
      <PageHeader title={`أهلاً ${user.fullName}`} description="ده اللي مستنّي حد النهاردة." />
      <Resource resource={desk} skeleton={LOADING}>
        {(data) => (
          <div className="space-y-5">
            <Notice tone="danger">{finish.error}</Notice>
            <DeskCounts counts={data.counts} onTab={onTab} />
            <DeskLists desk={data} isTeacher={user.role === 'TEACHER'} onFinish={finish.run} finishing={finish.pending} />
          </div>
        )}
      </Resource>
    </>
  )
}
