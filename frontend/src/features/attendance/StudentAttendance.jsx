import { useState } from 'react'
import { useResource } from '../../hooks/useResource'
import SectionTabs, { tabId } from '../assistant/SectionTabs'
import MySessions from './MySessions'
import MyHistory from './MyHistory'
import CheckInModal from './CheckInModal'
import { STUDENT_TABS } from './attendance.config'

const TABS_ID = 'my-attendance'

/** Student self-service: check into an open session, or read the attendance record. */
export default function StudentAttendance() {
  const [tab, setTab] = useState('sessions')
  const courses = useResource('/attendance/my-courses')
  const history = useResource('/attendance/my')
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [checkinFor, setCheckinFor] = useState(null)
  const closeCheckIn = () => { setCheckinFor(null); courses.reload(); history.reload() }

  return (
    <div className="space-y-5">
      <SectionTabs idBase={TABS_ID} label="الحضور" tabs={STUDENT_TABS} value={tab} onChange={setTab} />
      <div role="tabpanel" aria-labelledby={tabId(TABS_ID, tab)}>
        {tab === 'sessions'
          ? <MySessions resource={courses} selected={selectedCourse} onSelect={setSelectedCourse} onCheckIn={setCheckinFor} />
          : <MyHistory resource={history} />}
      </div>
      {checkinFor && <CheckInModal session={checkinFor} onClose={closeCheckIn} />}
    </div>
  )
}
