import api from '../../lib/api'
import { AddLesson, AddModule, ConfirmDelete, EditLesson, EditModule } from '../course/CourseModals'
import AddMaterials from '../course/AddMaterials'

/**
 * The one dialog a course screen has open at a time, chosen by `modal.type`. `onDone` closes it and reloads;
 * `onLessonDeleted` lets the screen step out of a lesson that no longer exists.
 */
export default function CourseDialogs({ modal, courseId, onClose, onDone, onLessonDeleted }) {
  if (!modal) return null
  const common = { onClose, onSaved: onDone }
  switch (modal.type) {
    case 'module': return <AddModule courseId={courseId} {...common} />
    case 'lesson': return <AddLesson moduleId={modal.moduleId} {...common} />
    case 'editModule': return <EditModule module={modal.module} {...common} />
    case 'editLesson': return <EditLesson lesson={modal.lesson} {...common} />
    case 'material': return <AddMaterials lessonId={modal.lessonId} {...common} />
    case 'deleteModule': return (
      <ConfirmDelete title="حذف الوحدة" onClose={onClose}
        warning={`هيتم حذف الوحدة «${modal.module.title}» وكل دروسها وملفاتها، وتقدّم الطلاب فيها. مش هينفع تتراجع.`}
        onConfirm={async () => { await api.delete(`/courses/modules/${modal.module.id}`); onDone() }} />
    )
    case 'deleteLesson': return (
      <ConfirmDelete title="حذف الدرس" onClose={onClose}
        warning={`هيتم حذف الدرس «${modal.lesson.title}» وملفاته وأسئلته، وتقدّم الطلاب فيه. مش هينفع تتراجع.`}
        onConfirm={async () => { await api.delete(`/courses/lessons/${modal.lesson.id}`); onLessonDeleted(modal.lesson); onDone() }} />
    )
    default: return null
  }
}
