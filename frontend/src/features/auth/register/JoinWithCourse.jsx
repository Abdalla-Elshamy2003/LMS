import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../lib/auth'
import { apiErrorMessage } from '../../../lib/apiError'
import { Spinner } from '../../../components/ui'
import BoardNotice from '../../../components/BoardNotice'

/** A signed-in student who opened a course's signup link: add the teacher and the course to the account they have. */
export default function JoinWithCourse({ slug, courseId }) {
  const { joinTeacher } = useAuth()
  const [error, setError] = useState('')
  useEffect(() => {
    joinTeacher(slug, Number(courseId), `/app/courses?focus=${courseId}`)
      .catch((e) => setError(apiErrorMessage(e, 'تعذّر إضافة الكورس لحسابك')))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, courseId])

  if (error) return <BoardNotice title={error}><Link to="/app" className="btn-primary">روح للوحتك</Link></BoardNotice>
  return (
    <BoardNotice title="بنضيف الكورس لحسابك…">
      <Spinner className="h-8 w-8" />
    </BoardNotice>
  )
}
