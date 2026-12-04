import { useState } from 'react'
import { useResource } from '../../../hooks/useResource'
import { useAuth } from '../../../lib/auth'
import { apiErrorMessage } from '../../../lib/apiError'

/**
 * Everything the teacher's public page needs: the page data, and — for a signed-in student — whether they already
 * study with this teacher and the action that takes them in. A student joins with the account they already have
 * (or just goes in): no second registration, no second password.
 */
export function useTeacherLanding(slug) {
  const page = useResource(`/public/academies/${slug || 'default'}`)
  const { user, joinTeacher, switchTeacher } = useAuth()
  const asStudent = user?.role === 'STUDENT'
  const teachers = useResource(asStudent ? '/me/teachers' : null)
  const mine = teachers.data ?? (teachers.error ? [] : null)
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState('')

  const teacherSlug = page.data?.profile.slug
  const seat = mine?.find((m) => m.slug === teacherSlug)

  // A course clicked here is asked for right away (free: open, paid: waiting for payment on the dashboard),
  // with this teacher joined on the way if they're new to the student.
  const enter = async (courseId) => {
    if (joining) return
    setJoining(true); setJoinError('')
    try {
      if (courseId) await joinTeacher(teacherSlug, courseId, `/app/courses?focus=${courseId}`)
      else if (seat) await switchTeacher(seat.userId, '/app/courses')
      else await joinTeacher(teacherSlug, null, '/app/courses')
    } catch (e) { setJoinError(apiErrorMessage(e, 'تعذّر الانضمام للمستر، حاول تاني')); setJoining(false) }
  }

  return { ...page, asStudent, mine, seat, joining, joinError, clearJoinError: () => setJoinError(''), enter }
}
