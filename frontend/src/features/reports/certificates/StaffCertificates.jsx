import { useState } from 'react'
import { Award, Plus, Search } from 'lucide-react'
import { useResource } from '../../../hooks/useResource'
import { Avatar, EmptyState, Resource, SkeletonList } from '../../../components/ui'
import CertificateList from './CertificateList'
import IssueCertificateModal from './IssueCertificateModal'

function StudentPicker({ students, selectedId, onSelect }) {
  const [q, setQ] = useState('')
  const filtered = students.filter((s) => !q || s.fullName.includes(q) || s.code.includes(q))
  return (
    <>
      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="input ps-10" placeholder="ابحث عن طالب..." aria-label="ابحث عن طالب بالاسم أو الكود" />
      </div>
      <ul className="max-h-[40vh] space-y-1 overflow-y-auto lg:max-h-[60vh]">
        {filtered.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onSelect(s)} aria-pressed={selectedId === s.id}
              className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start transition ${selectedId === s.id ? 'bg-brand-50 ring-1 ring-brand-300' : 'hover:bg-ink-50'}`}>
              <Avatar name={s.fullName} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink-800">{s.fullName}</span>
                <bdi dir="ltr" className="block text-end text-xs text-ink-500">{s.code}</bdi>
              </span>
            </button>
          </li>
        ))}
        {filtered.length === 0 && <li className="py-6 text-center text-sm text-ink-500">لا يوجد طلاب مطابقون</li>}
      </ul>
    </>
  )
}

/** Staff view: pick a student, see their certificates, and issue one when the role allows. */
export default function StaffCertificates({ canIssue }) {
  const students = useResource('/students/all')
  const [selected, setSelected] = useState(null)
  const [showIssue, setShowIssue] = useState(false)
  const certs = useResource(selected ? `/certificates/student/${selected.id}` : null)

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="card p-4 sm:p-5 lg:col-span-1" aria-label="الطلاب">
        <Resource resource={students} skeleton={<SkeletonList rows={6} className="h-12" />}>
          {(list) => <StudentPicker students={list} selectedId={selected?.id} onSelect={setSelected} />}
        </Resource>
      </section>

      <div className="lg:col-span-2">
        {!selected ? (
          <div className="card"><EmptyState icon={Award} title="اختر طالباً لعرض شهاداته" /></div>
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
