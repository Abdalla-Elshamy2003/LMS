import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ExternalLink, Eye, EyeOff, GraduationCap, KeyRound, LogIn, Pencil, Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { DataTable, Ltr } from '../_shared'
import DeleteTeacherModal from '../studio/DeleteTeacherModal'
import { enterWorkspace } from '../studio/workspace'
import CredentialsModal from './CredentialsModal'
import Thumb from './Thumb'
import VisibilityTag from './VisibilityTag'
import { useFlashAction } from './useFlash'

const count = (key, header) => ({ key, header, sortable: true, cell: (t) => <span className="tabular font-semibold text-ink-900">{fmtNum(t[key])}</span> })

const COLUMNS = [
  {
    key: 'name', header: 'المدرس', sortable: true,
    cell: (t) => (
      <div className="flex items-center gap-3">
        <Thumb src={t.photoUrl} top />
        <div className="min-w-0">
          <Link to={`/app/control/teachers/${t.academyId}`} className="font-semibold text-ink-900 hover:text-brand-700 hover:underline">{t.name}</Link>
          <p className="text-xs text-ink-500">{t.subject} · <Ltr>/t/{t.slug}</Ltr></p>
          {t.blockedReason && <Link to="/app/blocks" title={t.blockedReason} className="mt-1 inline-block"><Tag tone="danger">محظور</Tag></Link>}
        </div>
      </div>
    ),
  },
  { key: 'username', header: 'اسم الدخول', cell: (t) => <Ltr className="text-xs text-ink-600">{t.username}</Ltr> },
  count('students', 'الطلاب'),
  count('courses', 'الكورسات'),
  count('videos', 'الفيديوهات'),
  {
    key: 'packages', header: 'الباقات',
    cell: (t) => (t.packages.length
      ? <div className="flex flex-wrap gap-1">{t.packages.map((p) => <Tag key={p} tone="grape">{p}</Tag>)}</div>
      : '—'),
  },
  { key: 'published', header: 'الصفحة', cell: (t) => <VisibilityTag visible={t.published} /> },
]

const EMPTY = { icon: GraduationCap, title: 'لسه مفيش مدرسين', hint: 'ابدأ بإضافة أول مدرس' }

export default function TeachersTab({ say, fail, owner }) {
  const navigate = useNavigate()
  const teachers = useResource('/admin/teachers')
  const [creds, setCreds] = useState(null)
  const [removing, setRemoving] = useState(null)

  const publish = useFlashAction((t) => api.put(`/admin/teachers/${t.academyId}/published`, { published: !t.published }), {
    fail, fallback: 'تعذّر تغيير حالة الصفحة',
    onSuccess: async (_, t) => { await teachers.reload(); say(t.published ? `${t.name} اتخفى من الموقع` : `${t.name} بقى ظاهر في الموقع`) },
  })

  const rowActions = (t) => [
    { label: 'تعديل الكل', icon: Pencil, onClick: () => navigate(`/app/control/teachers/${t.academyId}`) },
    { label: 'ادخل المساحة', icon: LogIn, onClick: () => enterWorkspace(t) },
    { label: 'افتح الصفحة', icon: ExternalLink, hidden: !t.published, onClick: () => window.open(`/t/${t.slug}`, '_blank', 'noopener,noreferrer') },
    { label: t.published ? 'إخفاء من الموقع' : 'إظهار في الموقع', icon: t.published ? EyeOff : Eye, disabled: publish.pending, onClick: () => publish.run(t) },
    { label: 'بيانات الدخول', icon: KeyRound, onClick: () => setCreds(t) },
    { label: 'حذف', icon: Trash2, danger: true, hidden: !owner, onClick: () => setRemoving(t) },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-ink-600">«ظاهر» يعني المدرس باين في الصفحة الرئيسية وصفحته شغالة. اضغط على اسم أي مدرس عشان تعدّل كل حاجة بتاعته وكورساته من صفحة واحدة.</p>
        <Link to="/app/control/teachers/new" className="btn-primary"><Plus size={17} aria-hidden="true" />مدرس جديد بكورساته</Link>
      </div>
      <DataTable caption="المدرسين" columns={COLUMNS} rows={teachers.data} rowKey={(t) => t.academyId}
        loading={teachers.loading} error={teachers.error} onRetry={teachers.reload} empty={EMPTY} rowActions={rowActions} />
      <CredentialsModal teacher={creds} onClose={() => setCreds(null)}
        onSaved={async (msg) => { setCreds(null); await teachers.reload(); say(msg) }} />
      <DeleteTeacherModal open={!!removing} teacher={removing} onClose={() => setRemoving(null)}
        onDeleted={async (msg) => { setRemoving(null); await teachers.reload(); say(msg) }} />
    </div>
  )
}
