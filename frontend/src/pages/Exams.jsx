import { useAuth } from '../lib/auth'
import StudentExams from '../features/learning/exams/StudentExams'
import StaffExams from '../features/learning/exams/StaffExams'
import { EXAM_STAFF } from '../features/learning/exams/exams.config'

export default function Exams() {
  const { user } = useAuth()
  if (user.role === 'STUDENT') return <StudentExams />
  return <StaffExams canAuthor={EXAM_STAFF.includes(user.role)} />
}
