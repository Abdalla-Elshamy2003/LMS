import { useCallback, useState } from 'react'
import { Award } from 'lucide-react'
import api from '../../../lib/api'
import { useResource, useAction } from '../../../hooks/useResource'
import { Field, Modal } from '../../../components/ui'

const GRADES = ['ممتاز', 'جيد جداً', 'جيد', 'مقبول']

export default function IssueCertificateModal({ student, onClose, onIssued }) {
  const courses = useResource(`/certificates/student/${student.id}/courses`, { initial: [] })
  const [courseId, setCourseId] = useState('')
  const [grade, setGrade] = useState(GRADES[0])
  const post = useCallback((body) => api.post('/certificates/issue', body), [])
  const issue = useAction(post, { onSuccess: onIssued })

  const submit = (e) => {
    e.preventDefault()
    issue.run({ studentId: student.id, courseId: courseId || null, grade })
  }

  return (
    <Modal open onClose={onClose} icon={Award} tone="sun" title={`إصدار شهادة — ${student.fullName}`}
      footer={(
        <>
          <button type="submit" form="issue-certificate-form" disabled={issue.pending} className="btn-primary">{issue.pending ? 'جارٍ الإصدار...' : 'إصدار الشهادة'}</button>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="issue-certificate-form" onSubmit={submit} className="space-y-4">
        <Field label="الكورس (اختياري)">
          {(p) => (
            <select {...p} className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">— شهادة عامة بدون كورس محدد —</option>
              {(courses.data || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          )}
        </Field>
        <Field label="التقدير">
          {(p) => (
            <select {...p} className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          )}
        </Field>
        {issue.error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{issue.error}</p>}
      </form>
    </Modal>
  )
}
