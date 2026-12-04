import { useAuth } from '../lib/auth'
import MyHomework from '../features/learning/homework/MyHomework'
import StaffHomework from '../features/learning/homework/StaffHomework'
import { HOMEWORK_STAFF } from '../features/learning/homework/homework.config'

export default function Homework() {
  const { user } = useAuth()
  if (user.role === 'STUDENT') return <MyHomework />
  return <StaffHomework isStaff={HOMEWORK_STAFF.includes(user.role)} />
}
