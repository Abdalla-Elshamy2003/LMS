import { useState } from 'react'
import { Building2, KeyRound, Lock, Plus, Unlock } from 'lucide-react'
import api from '../../lib/api'
import { fmtDate } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { EmptyState, PageHeader, Resource, SkeletonList, Tag } from '../../components/ui'
import { CredentialsModal, IssuedCredentials, NewCenterModal } from './CenterAccessModals'
import { ActionNotice, Code, DataTable, Phone, Td } from './centerUi'
import { useDeskAction } from './useDeskAction'
import { num } from './centerUtils'

const COLUMNS = ['السنتر', 'اسم الدخول', 'المدرسين', 'الطلاب', 'اتفتح', 'الحالة', '']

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

  const toggle = (c) => {
    if (c.active && !window.confirm(`قفل ${c.name}؟ هيخرج من حسابه فوراً لحد ما تفتحه تاني.`)) return
    desk.run({ key: c.id, call: () => api.put(`/admin/centers/${c.id}/active`, { active: !c.active }), ok: c.active ? `اتقفل ${c.name}` : `اتفتح ${c.name}`, fail: 'تعذّر الحفظ' })
  }
  const opened = async (row, password) => { setAdding(false); await centers.reload(); setIssued({ name: row.name, username: row.username, password }) }
  const credentialsSaved = async (row, password) => {
    setCreds(null); await centers.reload()
    if (password) setIssued({ name: row.name, username: row.username, password }); else desk.say('اتحفظ اسم المستخدم')
  }
  const addButton = <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> سنتر جديد</button>

  return (
    <div className="space-y-5">
      {embedded ? <div className="flex justify-end">{addButton}</div> : (
        <PageHeader title="لوحة لكل سنتر" actions={addButton}
          description="افتح حساب لسنتر، وهو يضيف مدرسينه ومجموعاتهم وطلابهم، ويطبع كارتات QR، ويسجل الحضور والفلوس، وينزّل الكتب للحجز." />
      )}
      <ActionNotice notice={desk.notice} />
      {issued && <IssuedCredentials issued={issued} onClose={() => setIssued(null)} />}

      <Resource resource={centers} skeleton={<SkeletonList rows={4} />}
        empty={<div className="card"><EmptyState icon={Building2} title="لسه مفيش سناتر" hint="اضغط «سنتر جديد» وابعت بيانات الدخول لصاحب السنتر" /></div>}>
        {(rows) => (
          <div className="card overflow-hidden">
            <DataTable columns={COLUMNS}>
              {rows.map((c) => (
                <tr key={c.id}>
                  <Td>
                    <b className="block font-semibold text-ink-900">{c.name}</b>
                    <span className="text-xs text-ink-600"><Phone value={c.phone} />{c.phone && c.address && ' · '}{c.address}</span>
                  </Td>
                  <Td><Code className="text-xs text-ink-700">{c.username}</Code></Td>
                  <Td className="font-semibold">{num(c.teachers)}</Td>
                  <Td className="font-semibold">{num(c.students)}</Td>
                  <Td className="text-xs text-ink-600">{fmtDate(c.createdAt)}</Td>
                  <Td>{c.active ? <Tag tone="success">شغال</Tag> : <Tag tone="danger">مقفول</Tag>}</Td>
                  <Td>
                    <div className="flex justify-end gap-1.5">
                      <button type="button" className="btn-ghost px-4" onClick={() => setCreds(c)}><KeyRound size={16} aria-hidden="true" /> بيانات الدخول</button>
                      <button type="button" className="btn-ghost px-4" disabled={desk.busyKey === c.id} onClick={() => toggle(c)}>
                        {c.active ? <><Lock size={16} aria-hidden="true" /> قفل</> : <><Unlock size={16} aria-hidden="true" /> فتح</>}
                      </button>
                    </div>
                  </Td>
                </tr>
              ))}
            </DataTable>
          </div>
        )}
      </Resource>

      {adding && <NewCenterModal onClose={() => setAdding(false)} onSaved={opened} />}
      {creds && <CredentialsModal center={creds} onClose={() => setCreds(null)} onSaved={credentialsSaved} />}
    </div>
  )
}
