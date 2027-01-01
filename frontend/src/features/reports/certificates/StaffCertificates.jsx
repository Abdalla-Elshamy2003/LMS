import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useResource } from '../../../hooks/useResource'
import { Avatar, EmptyState } from '../../../components/ui'
import { StudentPicker } from '../../_shared'
import CertificateList from './CertificateList'
import IssueCertificateModal from './IssueCertificateModal'

/** Staff view: pick a student, see their certificates, and issue one when the role allows. */
export default function StaffCertificates({ canIssue }) {
  const [selected, setSelected] = useState(null)
  const [showIssue, setShowIssue] = useState(false)
  const certs = useResource(selected ? `/certificates/student/${selected.id}` : null)

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="card min-w-0 self-start p-4 sm:p-5 lg:col-span-1" aria-label="الطلاب">
        <StudentPicker label="اختار الطالب" value={selected} onChange={setSelected} />
      </section>

      <div className="min-w-0 lg:col-span-2">
        {!selected ? (
          <div className="card"><EmptyState topic="students" title="اختر طالباً لعرض شهاداته" /></div>
        ) : (
          <div className="space-y-5">
            <div className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={selected.fullName} size={44} />
                <div className="min-w-0">
                  <h2 className="section-title truncate">{selected.fullName}</h2>
                  <bdi dir="ltr" className="text-xs text-ink-500">{selected.code}</bdi>
                </div>
              </div>
              {canIssue && <button type="button" onClick={() => setShowIssue(true)} className="btn-primary w-full sm:w-auto"><Plus size={16} aria-hidden="true" />إصدار شهادة</button>}
            </div>
            <CertificateList certs={certs.data} loading={certs.loading && certs.data == null} error={certs.data == null ? certs.error : null}
              onRetry={certs.reload} emptyTitle="لا توجد شهادات لهذا الطالب" columns="" />
          </div>
        )}
      </div>

      {showIssue && selected && (
        <IssueCertificateModal student={selected} onClose={() => setShowIssue(false)} onIssued={() => { setShowIssue(false); certs.reload() }} />
      )}
    </div>
  )
}
