import { useState } from 'react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Resource, SkeletonList } from '../../components/ui'
import SectionTabs, { tabId } from '../assistant/SectionTabs'
import BlockDialog from './BlockDialog'
import BlockedNow from './BlockedNow'
import TeachersTable from './TeachersTable'
import AdminStudents from './AdminStudents'
import { ADMIN_TABS, liftUrl } from './blocks.config'

const TABS_ID = 'admin-blocks'

/** Head office: who is blocked now, every teacher, every student. `say`/`fail` report the outcome at the top of the page. */
export default function AdminBlocks({ say, fail }) {
  const [tab, setTab] = useState('blocked')
  const [target, setTarget] = useState(null)
  const blocks = useResource('/admin/blocks')
  const lift = useAction(async (row) => {
    try { await api.delete(liftUrl(row)); await blocks.reload(); say(`اتفك الحظر عن ${row.name}`) }
    catch (e) { fail(e, 'تعذّر فك الحظر') }
  })

  return (
    <Resource resource={blocks} skeleton={<SkeletonList rows={4} className="h-14" />}>
      {(data) => (
        <div className="space-y-4">
          <SectionTabs idBase={TABS_ID} label="أقسام الحظر" value={tab} onChange={setTab}
            tabs={ADMIN_TABS.map((t) => (t.key === 'blocked' ? { ...t, count: data.blocked.length } : t))} />
          <div role="tabpanel" aria-labelledby={tabId(TABS_ID, tab)}>
            {tab === 'blocked' && <BlockedNow rows={data.blocked} onLift={lift.run} pending={lift.pending} />}
            {tab === 'teachers' && <TeachersTable teachers={data.teachers} onLift={lift.run} onBlock={setTarget} pending={lift.pending} />}
            {tab === 'students' && <AdminStudents onLift={lift.run} onBlock={setTarget} pending={lift.pending} />}
          </div>
          <BlockDialog target={target} onClose={() => setTarget(null)} fail={fail}
            onDone={async (msg) => { setTarget(null); await blocks.reload(); say(msg) }} />
        </div>
      )}
    </Resource>
  )
}
