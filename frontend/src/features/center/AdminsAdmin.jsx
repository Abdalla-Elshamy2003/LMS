import { useState } from 'react'
import { KeyRound, Lock, Plus, Unlock, UserCog } from 'lucide-react'
import api from '../../lib/api'
import { fmtDate, fmtDateTime } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { EmptyState, PageHeader, Resource, SkeletonList, Tag } from '../../components/ui'
import { NewAdminModal, PasswordModal } from './AdminModals'
import { ActionNotice, Code, DataTable, Td } from './centerUi'
import { useDeskAction } from './useDeskAction'

const COLUMNS = ['الاسم', 'اسم الدخول', 'الصلاحية', 'آخر دخول', 'الحالة', '']

/**
 * The platform's admins, stored in the database like every account: add an admin with a username and password, lock
 * or reopen one, or give one a new password. Nobody locks themselves, and the last active owner can't be locked.
 */
export default function AdminsAdmin({ embedded = false }) {
  const admins = useResource('/admin/admins')
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState(null)
  const desk = useDeskAction(admins.reload)

  const toggle = (a) => {
    const active = a.status === 'ACTIVE'
    if (active && !window.confirm(`قفل حساب ${a.fullName}؟`)) return
    desk.run({ key: a.id, call: () => api.put(`/admin/admins/${a.id}/active`, { active: !active }), ok: active ? `اتقفل ${a.fullName}` : `اتفتح ${a.fullName}`, fail: 'تعذّر الحفظ' })
  }
  const added = async (row) => { setAdding(false); await admins.reload(); desk.say(`اتضاف ${row.fullName} — يدخل باسم المستخدم ${row.username}`) }
  const passwordSet = () => { desk.say(`اتغيرت كلمة مرور ${resetting.fullName}`); setResetting(null) }
  const addButton = <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> أدمن جديد</button>

  return (
    <div className="space-y-5">
      {embedded ? <div className="flex justify-end">{addButton}</div> : (
        <PageHeader title="مين يقدر يدير المنصة" actions={addButton}
          description="كل أدمن ليه اسم مستخدم وكلمة مرور خاصين بيه، ومحفوظين في قاعدة البيانات. أي تغيير بيتسجل في سجل التدقيق." />
      )}
      <ActionNotice notice={desk.notice} />

      <Resource resource={admins} skeleton={<SkeletonList rows={4} />} empty={<div className="card"><EmptyState icon={UserCog} title="مفيش أدمنز" /></div>}>
        {(rows) => (
          <div className="card overflow-hidden">
            <DataTable columns={COLUMNS}>
              {rows.map((a) => {
                const active = a.status === 'ACTIVE'
                return (
                  <tr key={a.id}>
                    <Td>
                      <span className="flex flex-wrap items-center gap-2"><b className="font-semibold text-ink-900">{a.fullName}</b>{a.you && <Tag tone="brand">انت</Tag>}</span>
                      <span className="block text-xs text-ink-600">من {fmtDate(a.createdAt)}</span>
                    </Td>
                    <Td><Code className="text-xs text-ink-700">{a.username}</Code></Td>
                    <Td className="text-xs">{a.roleArabic}</Td>
                    <Td className="text-xs text-ink-600">{a.lastLoginAt ? fmtDateTime(a.lastLoginAt) : '—'}</Td>
                    <Td>{active ? <Tag tone="success">شغال</Tag> : <Tag tone="danger">مقفول</Tag>}</Td>
                    <Td>
                      {!a.you && (
                        <div className="flex justify-end gap-1.5">
                          <button type="button" className="btn-ghost px-4" onClick={() => setResetting(a)}><KeyRound size={16} aria-hidden="true" /> كلمة مرور</button>
                          <button type="button" className="btn-ghost px-4" disabled={desk.busyKey === a.id} onClick={() => toggle(a)}>
                            {active ? <><Lock size={16} aria-hidden="true" /> قفل</> : <><Unlock size={16} aria-hidden="true" /> فتح</>}
                          </button>
                        </div>
                      )}
                    </Td>
                  </tr>
                )
              })}
            </DataTable>
          </div>
        )}
      </Resource>

      {adding && <NewAdminModal onClose={() => setAdding(false)} onSaved={added} />}
      {resetting && <PasswordModal admin={resetting} onClose={() => setResetting(null)} onSaved={passwordSet} />}
    </div>
  )
}
