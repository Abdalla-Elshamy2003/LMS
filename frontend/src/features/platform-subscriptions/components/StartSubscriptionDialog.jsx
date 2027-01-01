import { useState } from 'react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { Field } from '../../../components/ui'
import { ownerType } from '../adminSubscriptions'
import { plansFor } from '../plans'
import ConfirmTransferDialog from './ConfirmTransferDialog'
import PlanPicker, { planBody, planProblems } from './PlanPicker'

/** Puts an account from before the plans on one, once its first transfer is on the statement. */
export default function StartSubscriptionDialog({ plans, onClose, onDone }) {
  const owners = useResource('/admin/platform-subscriptions/unsubscribed-owners')
  const [ownerId, setOwnerId] = useState('')
  const [choice, setChoice] = useState({ planKey: '', monthlyPrice: '' })
  const [problems, setProblems] = useState({})
  const start = useAction((payment) => api.post('/admin/platform-subscriptions', { ownerId: Number(ownerId), ...planBody(plans, choice), payment }), { onSuccess: onDone })
  const owner = owners.data?.find((o) => String(o.id) === ownerId)
  const offered = owner ? plansFor(plans, owner.type) : []
  const plan = offered.find((p) => p.key === choice.planKey)
  const required = plan ? (plan.custom ? Number(choice.monthlyPrice) || null : plan.monthlyPrice) : null
  const check = () => {
    const found = { ...(!owner && { owner: 'اختار الحساب.' }), ...planProblems(offered, choice) }
    setProblems(found)
    return !Object.keys(found).length
  }
  return (
    <ConfirmTransferDialog title="ابدأ اشتراك لحساب موجود" required={required} confirmLabel="ابدأ الاشتراك" check={check}
      pending={start.pending} error={start.error || owners.error} onConfirm={start.run} onClose={onClose}
      effect="الاشتراك هيبدأ النهارده لمدة شهر، ومعاه الأيام الهدية مرة واحدة.">
      <Field label="الحساب" required error={problems.owner} hint="الحسابات اللي مفيش عليها اشتراك بس.">
        {(p) => (
          <select {...p} className="input" value={ownerId} disabled={!owners.data} onChange={(e) => { setOwnerId(e.target.value); setChoice({ planKey: '', monthlyPrice: '' }); setProblems({}) }}>
            <option value="">{owners.data ? 'اختار الحساب' : 'لحظة...'}</option>
            {owners.data?.map((o) => <option key={o.id} value={o.id}>{o.name} ({ownerType(o.type)?.label})</option>)}
          </select>
        )}
      </Field>
      {owner && <PlanPicker plans={offered} value={choice} problems={problems} onChange={(next) => { setChoice(next); setProblems({}) }} />}
    </ConfirmTransferDialog>
  )
}
