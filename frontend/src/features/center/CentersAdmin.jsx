import { useState } from 'react'
import { KeyRound, Lock, Plus, Unlock } from 'lucide-react'
import api from '../../lib/api'
import { fmtDate } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { CredentialsModal, IssuedCredentials, NewCenterModal } from './CenterAccessModals'
import { ActionNotice, Code, Phone } from './centerUi'
import { useConfirm } from '../_shared/useConfirm'
import { useDeskAction } from './useDeskAction'
import { num } from './centerUtils'
import PageHero from '../../components/shell/PageHero'

const COLUMNS = [
  {
    key: 'name', header: 'السنتر', primary: true, sortable: true,
    cell: (c) => (
      <>
        <b className="block font-semibold text-ink-900">{c.name}</b>
        <span className="text-xs text-ink-600"><Phone value={c.phone} />{c.phone && c.address && ' · '}{c.address}</span>
      </>
    ),
  },
  { key: 'username', header: 'اسم الدخول', cell: (c) => <Code className="text-xs text-ink-700">{c.username}</Code> },
  { key: 'teachers', header: 'المدرسين', sortable: true, cell: (c) => <span className="font-semibold">{num(c.teachers)}</span> },
  { key: 'students', header: 'الطلاب', sortable: true, cell: (c) => <span className="font-semibold">{num(c.students)}</span> },
  { key: 'createdAt', header: 'اتفتح', hideOnMobile: true, cell: (c) => <span className="text-xs text-ink-600">{fmtDate(c.createdAt)}</span> },
  { key: 'active', header: 'الحالة', cell: (c) => (c.active ? <Tag tone="success">شغال</Tag> : <Tag tone="danger">مقفول</Tag>) },
]

/**
 * Head office: the tutoring centers. Opening one creates its own space and a sign-in for its manager; the center then
 * runs its teachers, groups, students, attendance, accounts and books by itself.
 */
export default function CentersAdmin({ embedded = false }) {
  const centers = useResource('/admin/centers')
  const [adding, setAdding] = useState(false)
  const [creds, setCreds] = useState(null)
  const [issued, setIssued] = useState(null)
  const desk = useDeskAction(centers.reload)

  const [ask, dialog] = useConfirm()
  const toggle = (c) => {
    const save = () => desk.run({ key: c.id, call: () => api.put(`/admin/centers/${c.id}/active`, { active: !c.active }), ok: c.active ? `اتقفل ${c.name}` : `اتفتح ${c.name}`, fail: 'تعذّر الحفظ' })
    if (c.active) ask({ title: `تقفل ${c.name}؟`, text: 'هيخرج من حسابه فوراً لحد ما تفتحه تاني.', label: 'اقفل السنتر', onConfirm: save })
    else save()
  }
  const opened = async (row, password) => { setAdding(false); await centers.reload(); setIssued({ name: row.name, username: row.username, password }) }
  const credentialsSaved = async (row, password) => {
    setCreds(null); await centers.reload()
    if (password) setIssued({ name: row.name, username: row.username, password }); else desk.say('اتحفظ اسم المستخدم')
  }
  const rowActions = (c) => [
    { label: 'بيانات الدخول', icon: KeyRound, onClick: () => setCreds(c) },
    c.active
      ? { label: 'قفل', icon: Lock, danger: true, disabled: desk.busyKey === c.id, onClick: () => toggle(c) }
      : { label: 'فتح', icon: Unlock, disabled: desk.busyKey === c.id, onClick: () => toggle(c) },
  ]
  const addButton = <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> سنتر جديد</button>

  return (
    <div className="space-y-5">
      {dialog}
      {embedded ? <div className="flex justify-end">{addButton}</div> : (
        <PageHero title="لوحة لكل سنتر" actions={addButton}
          description="افتح حساب لسنتر، وهو يضيف مدرسينه ومجموعاتهم وطلابهم، ويطبع كارتات QR، ويسجل الحضور والفلوس، وينزّل الكتب للحجز." />
      )}
      <ActionNotice notice={desk.notice} />
      {issued && <IssuedCredentials issued={issued} onClose={() => setIssued(null)} />}

      <DataTable caption="السناتر" columns={COLUMNS} rows={centers.data} loading={centers.loading} error={centers.error} onRetry={centers.reload}
        rowActions={rowActions} actionsLabel={(c) => `خيارات ${c.name}`} topic="generic" skeletonRows={4}
        empty={{ title: 'لسه مفيش سناتر', hint: 'اضغط «سنتر جديد» وابعت بيانات الدخول لصاحب السنتر' }} />

      {adding && <NewCenterModal onClose={() => setAdding(false)} onSaved={opened} />}
      {creds && <CredentialsModal center={creds} onClose={() => setCreds(null)} onSaved={credentialsSaved} />}
    </div>
  )
}
