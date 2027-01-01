import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { Card, EmptyState } from '../../components/ui'
import { Notice } from '../_shared'
import BundleMemberRow from './BundleMemberRow'
import { MAX_MEMBERS, blankMember } from './bundleRules'

/** The package's teachers, in the order its page shows them: one line each, opened one at a time to edit. */
export default function BundleMembers({ members, academies, errors, onEdit }) {
  const [openKey, setOpenKey] = useState(null)
  const change = (fn) => onEdit((f) => ({ ...f, members: fn(f.members) }))
  const patch = (key, values) => change((list) => list.map((m) => (m.key === key ? { ...m, ...values } : m)))
  const move = (key, by) => change((list) => {
    const at = list.findIndex((m) => m.key === key), next = [...list]
    ;[next[at], next[at + by]] = [next[at + by], next[at]]
    return next
  })
  const add = () => { const m = blankMember(); change((list) => [...list, m]); setOpenKey(m.key) }
  const full = members.length >= MAX_MEMBERS
  const addButton = (className) => (
    <button type="button" data-field="add-teacher" className={className} disabled={full} onClick={add}><UserPlus size={16} aria-hidden="true" />ضيف مدرس</button>
  )

  return (
    <section className="space-y-4" aria-label="مدرسين الباقة">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-ink-700">
          اربط كل مدرس بصفحته: كورساته بتتفتح للمشتركين وفيديوهاته بتظهر في صفحة الباقة. مدرس من غير صفحة بيظهر «قريباً» ومش بيفتح حاجة.
        </p>
        {members.length > 0 && addButton('btn-soft')}
      </div>
      <Notice tone="danger">{errors.fields.members}</Notice>
      {full && <Notice>{`الباقة وصلت لأقصى عدد: ${fmtNum(MAX_MEMBERS)} مدرس.`}</Notice>}
      {members.length === 0
        ? <Card><EmptyState topic="students" title="لسه مفيش مدرسين في الباقة" hint="ضيف أول مدرس واختار صفحته." action={addButton('btn-primary')} /></Card>
        : (
          <ol className="card divide-y divide-ink-200 overflow-hidden">
            {members.map((m, i) => {
              const wrong = errors.members[m.key]
              return (
                <BundleMemberRow key={m.key} member={m} index={i} total={members.length} academies={academies} taken={members.filter((x) => x !== m).map((x) => x.academyId)}
                  errors={wrong || {}} open={openKey === m.key || Boolean(wrong)} onToggle={() => setOpenKey((k) => (k === m.key ? null : m.key))}
                  onChange={(values) => patch(m.key, values)} onMove={(by) => move(m.key, by)} onRemove={() => change((list) => list.filter((x) => x.key !== m.key))} />
              )
            })}
          </ol>
        )}
    </section>
  )
}
