import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../lib/auth'
import { apiErrorMessage } from '../../../lib/apiError'
import { Spinner } from '../../../components/ui'
import BoardNotice from '../../../components/BoardNotice'

/** A signed-in student who opened a course's link: add the teacher and the course to the account they have. */
export default function JoinWithCourse({ slug, courseId }) {
  const { joinTeacher } = useAuth()
  const [error, setError] = useState('')
  const join = useCallback(() => {
    setError('')
    joinTeacher(slug, Number(courseId), `/app/courses?focus=${courseId}`)
      .catch((e) => setError(apiErrorMessage(e, 'النت فصل أو حصلت مشكلة عندنا. جرّب تاني.')))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, courseId])
  useEffect(join, [join])

  if (error) {
    return (
      <BoardNotice title="دخلت حسابك، بس الكورس لسه ماتضافش" text={error}>
        <button type="button" onClick={join} className="btn-primary">جرّب تاني</button>
        <Link to="/app" replace className="btn-ghost">روح للوحتك</Link>
      </BoardNotice>
    )
  }
  return (
    <BoardNotice title="بنضيف الكورس لحسابك…">
      <Spinner className="h-8 w-8" />
    </BoardNotice>
  )
}
