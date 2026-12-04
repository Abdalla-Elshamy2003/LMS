import { useParams } from 'react-router-dom'
import TeacherStudioForm from '../features/studio/TeacherStudioForm'
import { useAuth } from '../lib/auth'

// Other screens still import the two dialogs from this path.
export { default as DeleteCourseModal } from '../features/studio/DeleteCourseModal'
export { default as DeleteTeacherModal } from '../features/studio/DeleteTeacherModal'

/**
 * Head office's one page for a teacher: who they are, their public page, their photos, how they sign in, whether they
 * show on the site, and every course they teach with its details — added, edited, hidden or deleted from here.
 * `/app/control/teachers/new` makes the teacher and their courses in one go; `/app/control/teachers/:id` edits them.
 */
export default function TeacherStudio() {
  const { academyId } = useParams()
  const { user } = useAuth()
  // Keyed by teacher, so moving from "new" to the saved teacher (or between teachers) starts from a clean form.
  return <TeacherStudioForm key={academyId} academyId={academyId} canDelete={user?.role === 'SUPER_ADMIN'} />
}
