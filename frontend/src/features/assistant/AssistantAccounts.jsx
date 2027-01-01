import { useState } from 'react'
import { Ban, CheckCircle2, KeyRound, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { DataTable, Ltr, Notice, useConfirm } from '../_shared'
import NewAssistantForm from './NewAssistantForm'
import ResetPasswordForm from './ResetPasswordForm'

const ACCOUNT_STATUS = { ACTIVE: { label: 'نشط', tone: 'success' }, OTHER: { label: 'موقوف', tone: 'warning' } }
const statusOf = (a) => ACCOUNT_STATUS[a.status] || ACCOUNT_STATUS.OTHER

const COLUMNS = [
  { key: 'fullName', header: 'المساعد', primary: true, sortable: true, cell: (a) => <span className="font-semibold text-ink-900">{a.fullName}</span> },
  { key: 'email', header: 'البريد (اسم الدخول)', cell: (a) => <Ltr>{a.email}</Ltr> },
  { key: 'status', header: 'الحالة', cell: (a) => <Tag tone={statusOf(a).tone}>{statusOf(a).label}</Tag> },
  { key: 'lastLoginAt', header: 'آخر دخول', sortable: true, cell: (a) => (a.lastLoginAt ? fmtDateTime(a.lastLoginAt) : 'لم يدخل بعد') },
]

function Accounts({ academyId }) {
  const base = `/academies/${academyId}/assistants`
  const list = useResource(base)
  const [message, setMessage] = useState('')
  const [resetting, setResetting] = useState(null)
  const change = useAction(async (request, success) => { setMessage(''); await request(); return success }, { onSuccess: setMessage })

  const [confirm, dialog] = useConfirm()

  const toggle = (a) => change.run(async () => { await api.put(`${base}/${a.id}`, { active: a.status !== 'ACTIVE' }); await list.reload() },
    a.status === 'ACTIVE' ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب')
  const reset = (a, password) => change.run(async () => { await api.put(`${base}/${a.id}`, { password }); setResetting(null) }, 'تم تغيير كلمة المرور')
  const remove = (a) => confirm({
    title: `تمسح حساب ${a.fullName}؟`, text: 'مش هيقدر يدخل تاني بالحساب ده.', label: 'امسح الحساب',
    onConfirm: () => change.run(async () => { await api.delete(`${base}/${a.id}`); await list.reload() }, 'تم حذف الحساب'),
  })
  const created = () => { list.reload(); setMessage('تم إنشاء حساب المساعد. يدخل بالبريد وكلمة المرور دول.') }
  const rowActions = (a) => [
    { label: 'كلمة مرور جديدة', icon: KeyRound, disabled: change.pending, onClick: () => setResetting(resetting?.id === a.id ? null : a) },
    { label: a.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل', icon: a.status === 'ACTIVE' ? Ban : CheckCircle2, disabled: change.pending, onClick: () => toggle(a) },
    { label: 'حذف الحساب', icon: Trash2, danger: true, disabled: change.pending, onClick: () => remove(a) },
  ]

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <NewAssistantForm base={base} onCreated={created} />
      <div className="min-w-0 space-y-4">
        <h2 className="section-title">المساعدون ({fmtNum(list.data?.length ?? 0)})</h2>
        <Notice tone="success">{message}</Notice>
        <Notice tone="danger">{change.error}</Notice>
        {resetting && <ResetPasswordForm key={resetting.id} assistant={resetting} pending={change.pending} onSave={reset} onCancel={() => setResetting(null)} />}
        <DataTable caption="حسابات المساعدين" columns={COLUMNS} rows={list.data || []} loading={list.loading} error={list.error} onRetry={list.reload}
          rowActions={rowActions} skeletonRows={3} topic="students"
          empty={{ title: 'لا يوجد مساعدون بعد', hint: 'أنشئ حساباً لمساعدك من النموذج.' }} />
      </div>
      {dialog}
    </div>
  )
}

/** The teacher's own assistants: create a login (email + password), suspend, reset the password, remove. */
export default function AssistantAccounts({ academyId }) {
  return <Accounts key={academyId} academyId={academyId} />
}
