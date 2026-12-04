import { useAuth } from '../lib/auth'
import StudentAttendance from '../features/attendance/StudentAttendance'
import StaffAttendance from '../features/attendance/StaffAttendance'
import PageHero from '../components/shell/PageHero'

/** Attendance: a student checks in and reads their record; staff mark rosters and show the session QR. */
export default function Attendance() {
  const { user } = useAuth()
  return (
    <>
      <PageHero />
      {user.role === 'STUDENT' ? <StudentAttendance /> : <StaffAttendance />}
    </>
  )
}
