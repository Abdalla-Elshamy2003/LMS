import { useState } from 'react'
import { KeyRound, Lock, Plus, Unlock } from 'lucide-react'
import api from '../../lib/api'
import { fmtDate, fmtDateTime } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { NewAdminModal, PasswordModal } from './AdminModals'
import { ActionNotice, Code } from './centerUi'
import { useConfirm } from '../_shared/useConfirm'
import { useDeskAction } from './useDeskAction'
import PageHero from '../../components/shell/PageHero'

const isActive = (a) => a.status === 'ACTIVE'

const COLUMNS = [
  {
    key: 'fullName', header: 'الاسم', primary: true, sortable: true,
    cell: (a) => (
      <>
        <span className="flex flex-wrap items-center gap-2"><b className="font-semibold text-ink-900">{a.fullName}</b>{a.you && <Tag tone="brand">انت</Tag>}</span>
        <span className="block text-xs text-ink-600">من {fmtDate(a.createdAt)}</span>
      </>
    ),
  },
  { key: 'username', header: 'اسم الدخول', cell: (a) => <Code className="text-xs text-ink-700">{a.username}</Code> },
  { key: 'roleArabic', header: 'الصلاحية', cell: (a) => <span className="text-xs">{a.roleArabic}</span> },
  { key: 'lastLoginAt', header: 'آخر دخول', cell: (a) => <span className="text-xs text-ink-600">{a.lastLoginAt ? fmtDateTime(a.lastLoginAt) : '—'}</span> },
  { key: 'status', header: 'الحالة', cell: (a) => (isActive(a) ? <Tag tone="success">شغال</Tag> : <Tag tone="danger">مقفول</Tag>) },
]

/**
 * The platform's admins, stored in the database like every account: add an admin with a username and password, lock
 * or reopen one, or give one a new password. Nobody locks themselves, and the last active owner can't be locked.
 */
export default function AdminsAdmin({ embedded = false }) {
  const admins = useResource('/admin/admins')
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState(null)
  const desk = useDeskAction(admins.reload)

  const [ask, dialog] = useConfirm()
  const toggle = (a) => {
    const active = isActive(a)
    const save = () => desk.run({ key: a.id, call: () => api.put(`/admin/admins/${a.id}/active`, { active: !active }), ok: active ? `اتقفل ${a.fullName}` : `اتفتح ${a.fullName}`, fail: 'تعذّر الحفظ' })
    if (active) ask({ title: `تقفل حساب ${a.fullName}؟`, text: 'مش هيقدر يدخل لحد ما تفتحه تاني.', label: 'اقفل الحساب', onConfirm: save })
    else save()
  }
  const added = async (row) => { setAdding(false); await admins.reload(); desk.say(`اتضاف ${row.fullName} — يدخل باسم المستخدم ${row.username}`) }
  const passwordSet = () => { desk.say(`اتغيرت كلمة مرور ${resetting.fullName}`); setResetting(null) }
  // Nobody changes or locks their own account from here.
  const rowActions = (a) => (a.you ? [] : [
    { label: 'كلمة مرور', icon: KeyRound, onClick: () => setResetting(a) },
    isActive(a)
      ? { label: 'قفل', icon: Lock, danger: true, disabled: desk.busyKey === a.id, onClick: () => toggle(a) }
      : { label: 'فتح', icon: Unlock, disabled: desk.busyKey === a.id, onClick: () => toggle(a) },
  ])
  const addButton = <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> أدمن جديد</button>

  return (
    <div className="space-y-5">
      {dialog}
      {embedded ? <div className="flex justify-end">{addButton}</div> : (
        <PageHero title="مين يقدر يدير المنصة" actions={addButton}
          description="كل أدمن ليه اسم مستخدم وكلمة مرور خاصين بيه، ومحفوظين في قاعدة البيانات. أي تغيير بيتسجل في سجل التدقيق." />
      )}
      <ActionNotice notice={desk.notice} />

      <DataTable caption="الأدمنز" columns={COLUMNS} rows={admins.data} loading={admins.loading} error={admins.error} onRetry={admins.reload}
        rowActions={rowActions} actionsLabel={(a) => `خيارات ${a.fullName}`} topic="generic" skeletonRows={4} empty={{ title: 'مفيش أدمنز' }} />

      {adding && <NewAdminModal onClose={() => setAdding(false)} onSaved={added} />}
      {resetting && <PasswordModal admin={resetting} onClose={() => setResetting(null)} onSaved={passwordSet} />}
    </div>
  )
}
