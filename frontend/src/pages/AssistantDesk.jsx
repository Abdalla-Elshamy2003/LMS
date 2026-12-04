import { useState } from 'react'
import { useAuth } from '../lib/auth'
import SectionTabs, { tabId } from '../features/assistant/SectionTabs'
import DeskToday from '../features/assistant/DeskToday'
import TasksTab from '../features/assistant/TasksTab'
import OpenNotes from '../features/assistant/OpenNotes'
import { DESK_TABS } from '../features/assistant/desk.config'
import PageHero from '../components/shell/PageHero'

const TABS_ID = 'assistant-desk'

/** The assistant's daily workspace - also the teacher's view of what they have handed over. */
export default function AssistantDesk() {
  const { user } = useAuth()
  const [tab, setTab] = useState('desk')
  return (
    <div className="space-y-5">
      <PageHero title={`أهلاً ${user.fullName}`} />
      <SectionTabs idBase={TABS_ID} label="أقسام مكتب المساعد" tabs={DESK_TABS} value={tab} onChange={setTab} />
      <div role="tabpanel" aria-labelledby={tabId(TABS_ID, tab)}>
        {tab === 'desk' && <DeskToday user={user} onTab={setTab} />}
        {tab === 'tasks' && <TasksTab user={user} />}
        {tab === 'notes' && <OpenNotes />}
      </div>
    </div>
  )
}
