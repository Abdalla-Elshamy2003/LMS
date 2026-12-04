import { ADMIN_ROLES } from './roles'

/** The link to a course (optionally to one lesson). Head-office roles carry the course's academy so the page opens inside it. */
export function courseHref(course, role, lessonId) {
  const query = new URLSearchParams()
  if (course.academyId && ADMIN_ROLES.includes(role)) query.set('academy', String(course.academyId))
  if (lessonId) query.set('lesson', String(lessonId))
  return `/app/courses/${course.id}${query.size ? `?${query}` : ''}`
}
