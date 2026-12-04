import { Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { Modal } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { Notice, PendingButton } from '../_shared'
import { useFlashAction } from '../control/useFlash'

/**
 * Deleting a course: says how many students lose it, and points at hiding for anyone who wants them to keep it.
 * Head office deletes through its own endpoint; a teacher (or head office in its own school) passes the course's `url`.
 */
export default function DeleteCourseModal({ open, course, onClose, onDeleted, fail, url }) {
  const remove = useFlashAction(() => api.delete(url || `/admin/courses/${course.id}`), {
    fail, fallback: 'تعذّر حذف الكورس', onError: onClose, onSuccess: () => onDeleted(),
  })
  return (
    <Modal open={open} onClose={onClose} title={`حذف ${course?.title || 'الكورس'}؟`} icon={Trash2} tone="danger"
      footer={(
        <>
          <PendingButton type="button" pending={remove.pending} icon={Trash2} onClick={() => remove.run()} className="btn-danger">احذف الكورس</PendingButton>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      <div className="space-y-4 text-sm leading-7 text-ink-700">
        <p>الكورس هيختفي من صفحة المدرس والموقع ولوحة التحكم ولوحة المدرس، والأكواد اللي لسه متستخدمتش هتتلغي.</p>
        {course?.students > 0
          ? <Notice tone="danger">فيه {fmtNum(course.students)} طالب مشترك فيه هيفقدوا الوصول ليه. لو عايزهم يفضلوا شايفينه، اخفيه بدل ما تحذفه.</Notice>
          : <Notice tone="info">مفيش طلاب مشتركين فيه دلوقتي.</Notice>}
      </div>
    </Modal>
  )
}
