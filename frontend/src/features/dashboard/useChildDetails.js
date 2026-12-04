import { useCallback, useEffect, useState } from 'react'
import api from '../../lib/api'

/**
 * Courses, exams and homework for each of a parent's children, keyed by child id.
 * An entry is undefined while loading, `{ error: true }` when its requests failed, otherwise the three lists.
 * (One request set per child, so this cannot be a single `useResource`.)
 */
export function useChildDetails(children) {
  const [details, setDetails] = useState({})

  const load = useCallback((id) => {
    setDetails((d) => ({ ...d, [id]: undefined }))
    return Promise.all([
      api.get(`/students/${id}`),
      api.get(`/exams/student/${id}`),
      api.get(`/homework/student/${id}`),
    ]).then(([student, exams, homework]) => {
      setDetails((d) => ({ ...d, [id]: { enrollments: student.data.enrollments || [], exams: exams.data || [], homework: homework.data || [] } }))
    }).catch(() => {
      setDetails((d) => ({ ...d, [id]: { error: true } }))
    })
  }, [])

  const ids = children.map((c) => c.id).join(',')
  useEffect(() => {
    if (ids) ids.split(',').forEach((id) => load(id))
  }, [ids, load])

  return { details, reload: load }
}
