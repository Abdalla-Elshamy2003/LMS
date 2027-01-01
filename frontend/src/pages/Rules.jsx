import { useState } from 'react'
import { Pencil, Plus, Power } from 'lucide-react'
import api from '../lib/api'
import { fmtNum } from '../lib/format'
import { useAction, useResource } from '../hooks/useResource'
import { Tag } from '../components/ui'
import { DataTable, Notice } from '../features/_shared'
import DeliveryLog from '../features/campaigns/DeliveryLog'
import RuleModal from '../features/campaigns/RuleModal'
import { TRIGGERS, channelLabel, splitChannels } from '../features/campaigns/rules.config'
import PageHero from '../components/shell/PageHero'

const EMPTY = { title: 'لا توجد قواعد', hint: 'أضف قاعدة عشان التنبيه يتبعت لوحده لما شرطها يتحقق.' }

const COLUMNS = [
  {
    key: 'name', header: 'القاعدة', primary: true, sortable: true,
    cell: (r) => (
      <>
        <p className="font-semibold text-ink-900">{r.name}</p>
        {r.template && <p className="mt-0.5 max-w-xs truncate text-xs text-ink-600">{r.template}</p>}
      </>
    ),
  },
  { key: 'triggerType', header: 'الشرط', sortable: true, sortValue: (r) => TRIGGERS[r.triggerType] || r.triggerType, cell: (r) => TRIGGERS[r.triggerType] || r.triggerType },
  { key: 'threshold', header: 'الحد', align: 'end', sortable: true, cell: (r) => (r.threshold != null ? fmtNum(r.threshold) : '—') },
  {
    key: 'channels', header: 'القنوات',
    cell: (r) => <span className="flex flex-wrap gap-1">{splitChannels(r.channels).map((c) => <Tag key={c} tone="brand">{channelLabel(c)}</Tag>)}</span>,
  },
  {
    key: 'notify', header: 'بيتبعت لـ',
    cell: (r) => [r.notifyParent && 'ولي الأمر', r.notifyTeacher && 'المدرس'].filter(Boolean).join('، ') || '—',
  },
  {
    key: 'active', header: 'الحالة', sortable: true, sortValue: (r) => (r.active ? 0 : 1),
    cell: (r) => (r.active ? <Tag tone="success">مفعّلة</Tag> : <Tag tone="neutral">متوقفة</Tag>),
  },
]

/** The notification engine: when a condition happens, a notice goes out to the parent or the teacher on its own. */
export default function Rules() {
  const rules = useResource('/notifications/rules')
  // `{}` opens the dialog for a new rule, a rule object opens it for editing.
  const [editing, setEditing] = useState(null)
  const toggle = useAction((id) => api.post(`/notifications/rules/${id}/toggle`), { onSuccess: rules.reload })
  const saved = () => { setEditing(null); rules.reload() }

  return (
    <>
      <PageHero title="محرّك التنبيهات الذكي"
        description="إذا حدث شرط معيّن، يتبعت تنبيه تلقائي لولي الأمر أو المدرس."
        actions={<button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} aria-hidden="true" />قاعدة جديدة</button>} />
      <Notice tone="danger" className="mb-4">{toggle.error}</Notice>
      <DataTable caption="قواعد التنبيهات" columns={COLUMNS} rows={rules.data}
        loading={rules.loading} error={rules.error} onRetry={rules.reload} empty={EMPTY} topic="messages"
        actionsLabel={(r) => `خيارات قاعدة ${r.name}`}
        rowActions={(r) => [
          { label: 'تعديل', icon: Pencil, onClick: () => setEditing(r) },
          { label: r.active ? 'إيقاف القاعدة' : 'تفعيل القاعدة', icon: Power, disabled: toggle.pending, onClick: () => toggle.run(r.id) },
        ]} />
      <DeliveryLog />
      {editing && <RuleModal rule={editing.id ? editing : undefined} onClose={() => setEditing(null)} onSaved={saved} />}
    </>
  )
}
