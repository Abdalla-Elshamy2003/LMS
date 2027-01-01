import { useState } from 'react'
import { Banknote, CheckCheck, CircleDollarSign, HandCoins, Hourglass, Percent, Scale, Send, XCircle } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { ErrorState, Field, Modal, PageLoader, StatTile } from '../../../components/ui'
import { ConfirmDialog, DataTable, FilterBar, FilterChips, Notice, PendingButton } from '../../_shared'
import ReasonDialog from '../../payments/ReasonDialog'
import { fmtDate, fmtNum } from '../../../lib/format'
import { fmtPlanMoney } from '../plans'
import { PAYMENT_METHODS, PAYOUT_TABS, paymentMethod, payoutState, payoutsInTab, periodLabel } from '../billing'
import { ownerType } from '../adminSubscriptions'
import { newRequestKey } from '../applicationFlow'
import { cairoToday, transferProblems } from '../paymentForm'
import { StatusChip } from './ApplicationPrimitives'

const Amount = ({ value, strong }) => <bdi className={`whitespace-nowrap ${strong ? 'font-bold text-ink-900' : ''} ${value < 0 ? 'text-rose-700' : ''}`}>{fmtPlanMoney(value)}</bdi>

const OWNER_COLUMNS = [
  { key: 'ownerName', header: 'العميل', primary: true, cell: (r) => <><span className="block font-semibold text-ink-900">{r.ownerName}</span><span className="text-xs text-ink-500">{ownerType(r.ownerType)?.label}</span></> },
  { key: 'payoutAccount', header: 'حساب التحويل', cell: (r) => (r.payoutAccount ? <bdi dir="ltr" className="select-all break-all font-mono text-xs">{r.payoutAccount}</bdi> : <span className="text-ink-500">مش مسجل</span>) },
  { key: 'share', header: 'نصيبه كله', sortable: true, sortValue: (r) => r.balance.ownerShare, cell: (r) => <Amount value={r.balance.ownerShare} /> },
  { key: 'paid', header: 'اتحوّل له', sortable: true, sortValue: (r) => r.balance.paid, cell: (r) => <Amount value={r.balance.paid} /> },
  { key: 'held', header: 'محجوز', sortable: true, sortValue: (r) => r.balance.held, cell: (r) => <Amount value={r.balance.held} /> },
  { key: 'available', header: 'متاح دلوقتي', sortable: true, sortValue: (r) => r.balance.available, cell: (r) => <Amount value={r.balance.available} strong /> },
  { key: 'openRequest', header: 'طلب مفتوح', cell: (r) => (r.openRequest ? <StatusChip tone="amber"><bdi>{fmtPlanMoney(r.openRequest.amount)}</bdi></StatusChip> : <span className="text-ink-500">مفيش</span>) },
]

const PAYOUT_COLUMNS = [
  { key: 'number', header: 'رقم التسوية', primary: true, cell: (p) => <><bdi dir="ltr" className="block font-mono text-xs font-semibold text-ink-900">{p.number}</bdi><span className="text-sm">{p.ownerName}</span></> },
  { key: 'period', header: 'الفترة', cell: (p) => periodLabel(p.period) || p.period },
  { key: 'amount', header: 'المبلغ', sortable: true, cell: (p) => <Amount value={p.amount} strong /> },
  { key: 'transfer', header: 'التحويل', cell: (p) => (p.reference ? <span className="text-xs">{paymentMethod(p.method)?.label} · <bdi dir="ltr" className="break-all font-mono">{p.reference}</bdi>{p.transferredAt && <span className="block text-ink-500">{fmtDate(p.transferredAt)}</span>}</span> : <span className="text-ink-500">لسه</span>) },
  { key: 'status', header: 'الحالة', cell: (p) => { const s = payoutState(p.status); return <><StatusChip tone={s?.tone}>{s?.label || p.status}</StatusChip>{p.note && <span className="mt-1 block text-xs text-ink-600">{p.note}</span>}</> } },
]

/** Money Droos already sent to an owner. On an open request the amount is the request's; otherwise it is typed, up to what is available. */
function TransferDialog({ target, pending, error, onConfirm, onClose }) {
  const { owner, request } = target
  const [form, setForm] = useState({ amount: request ? request.amount : owner.balance.available, method: 'INSTAPAY', reference: '', transferredOn: cairoToday(), note: '' })
  const [problems, setProblems] = useState({})
  // One key for this dialog: pressing again after a lost reply finds the same payout instead of recording a second one.
  const [idempotencyKey] = useState(() => newRequestKey())
  const input = (key, more) => (p) => <input {...p} {...more} className="input" value={form[key]} onChange={(e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setProblems((x) => ({ ...x, [key]: '' })) }} />
  const submit = (e) => {
    e.preventDefault()
    const found = transferProblems(form)
    const amount = Number(form.amount)
    if (!request && !(amount > 0 && amount <= owner.balance.available)) found.amount = `من صفر لحد المتاح (${fmtPlanMoney(owner.balance.available)}).`
    setProblems(found)
    if (Object.keys(found).length) return
    const transfer = { method: form.method, reference: form.reference.trim(), transferredOn: form.transferredOn }
    onConfirm(request ? transfer : { ...transfer, ownerId: owner.ownerId, amount, note: form.note.trim() || null, idempotencyKey })
  }
  return (
    <Modal open onClose={onClose} dismissable={!pending} icon={Send} title={`سجّل تحويل لـ ${owner.ownerName}`}
      footer={(
        <>
          <PendingButton form="transfer-form" pending={pending} icon={Send}>سجّل التحويل</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id="transfer-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm leading-6 text-ink-700">حوّل المبلغ من حسابك الأول، وبعدها سجّله هنا. {owner.payoutAccount ? <>حساب العميل: <bdi dir="ltr" className="select-all font-mono font-bold">{owner.payoutAccount}</bdi></> : 'العميل مش مسجّل حساب، فاسأله عليه.'}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {request
            ? <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-700 sm:col-span-2">المطلوب في الطلب: <b><bdi>{fmtPlanMoney(request.amount)}</bdi></b></p>
            : <Field label="المبلغ (ج.م)" required error={problems.amount}>{input('amount', { type: 'number', min: 0, step: '0.01', inputMode: 'decimal', dir: 'ltr' })}</Field>}
          <Field label="رقم العملية" required error={problems.reference}>{input('reference', { dir: 'ltr', maxLength: 120, autoComplete: 'off' })}</Field>
          <Field label="تاريخ التحويل" required error={problems.transferredOn}>{input('transferredOn', { type: 'date', max: cairoToday() })}</Field>
          <Field label="طريقة التحويل">
            {(p) => <select {...p} className="input" value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}>{Object.entries(PAYMENT_METHODS).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}</select>}
          </Field>
        </div>
        {!request && <Field label="ملاحظة (اختياري)">{input('note', { maxLength: 500 })}</Field>}
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}

/** A correction to what an owner is owed, with the direction chosen in words so nobody has to type a minus sign. */
function AdjustDialog({ owner, pending, error, onConfirm, onClose }) {
  const [form, setForm] = useState({ direction: 'take', amount: '', description: '' })
  const [problems, setProblems] = useState({})
  const [idempotencyKey] = useState(() => newRequestKey())
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setProblems((x) => ({ ...x, [key]: '' })) }
  const submit = (e) => {
    e.preventDefault()
    const amount = Number(form.amount)
    const found = { ...(!(amount > 0) && { amount: 'اكتب مبلغ أكبر من صفر.' }), ...(!form.description.trim() && { description: 'اكتب السبب.' }) }
    setProblems(found)
    if (!Object.keys(found).length) onConfirm({ ownerId: owner.ownerId, kind: 'ADJUSTMENT', amount: form.direction === 'take' ? amount : -amount, description: form.description.trim(), idempotencyKey })
  }
  return (
    <Modal open onClose={onClose} dismissable={!pending} icon={Scale} title={`تعديل رصيد ${owner.ownerName}`}
      footer={(
        <>
          <PendingButton form="adjust-form" pending={pending}>سجّل التعديل</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id="adjust-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm leading-6 text-ink-700">التعديل بيدخل على صافي المبيعات قبل التقسيم، والعميل بيشوفه بالسبب. مش بيتمسح، فلو غلطت سجّل تعديل عكسه.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="النوع">{(p) => <select {...p} className="input" value={form.direction} onChange={set('direction')}><option value="take">خصم من الصافي</option><option value="give">إضافة للصافي</option></select>}</Field>
          <Field label="المبلغ (ج.م)" required error={problems.amount}>{(p) => <input {...p} type="number" min="0" step="0.01" inputMode="decimal" dir="ltr" className="input" value={form.amount} onChange={set('amount')} />}</Field>
        </div>
        <Field label="السبب (العميل هيشوفه)" required error={problems.description}>{(p) => <input {...p} className="input" maxLength={300} value={form.description} onChange={set('description')} />}</Field>
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}

/**
 * The Control Center tab «التسويات», SUPER_ADMIN only: each owner's share of their sales, what was sent to them and
 * what they can be paid now. Droos makes the transfer outside the platform; this records it and checks it afterwards.
 */
export default function PlatformSettlementsAdmin({ say }) {
  const view = useResource('/admin/settlements')
  const payouts = useResource('/admin/settlement-payouts')
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('all')
  const [dialog, setDialog] = useState(null) // { name, owner?, request?, payout? }
  const act = useAction((url, body) => api.post(url, body), { onSuccess: () => { say(dialog.done); setDialog(null); view.reload(); payouts.reload() } })
  const open = (next) => { act.clearError(); setDialog(next) }
  if (!view.data) return view.error ? <div className="card"><ErrorState message={view.error} onRetry={view.reload} /></div> : <PageLoader />

  const v = view.data
  const rows = v.items.filter((r) => r.ownerName.toLowerCase().includes(q.trim().toLowerCase()))
  const shared = { pending: act.pending, error: act.error, onClose: () => setDialog(null) }
  const ownerActions = (owner) => [
    { label: 'سجّل تحويل', icon: Send, disabled: !owner.openRequest && owner.balance.available <= 0, onClick: () => open({ name: 'transfer', owner, request: owner.openRequest, done: 'التحويل اتسجل والعميل وصله إشعار.' }) },
    { label: 'عدّل الرصيد', icon: Scale, onClick: () => open({ name: 'adjust', owner, done: 'التعديل اتسجل.' }) },
  ]
  const payoutActions = (payout) => {
    const owner = v.items.find((r) => r.ownerId === payout.ownerId)
    return [
      { label: 'سجّل التحويل', icon: Send, hidden: payout.status !== 'REQUESTED' || !owner, onClick: () => open({ name: 'transfer', owner, request: payout, done: 'التحويل اتسجل والعميل وصله إشعار.' }) },
      { label: 'طابقته مع كشف الحساب', icon: CheckCheck, hidden: !payout.reference || !['TRANSFERRED', 'DISPUTED'].includes(payout.status), onClick: () => open({ name: 'reconcile', payout, done: 'التحويل اتطابق.' }) },
      { label: 'فيه مشكلة في التحويل', icon: Hourglass, hidden: !['TRANSFERRED', 'RECONCILED'].includes(payout.status), onClick: () => open({ name: 'dispute', payout, done: 'التحويل بقى قيد المراجعة.' }) },
      { label: 'الغي ورجّع المبلغ لرصيده', icon: XCircle, danger: true, hidden: !['REQUESTED', 'DISPUTED'].includes(payout.status), onClick: () => open({ name: 'cancel', payout, done: 'التسوية اتلغت والمبلغ رجع لرصيد العميل.' }) },
    ]
  }
  const payoutUrl = dialog?.payout && `/admin/settlement-payouts/${dialog.payout.id}`

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="مستحق للعملاء" value={fmtPlanMoney(v.outstanding)} hint="متاح ومحجوز" icon={HandCoins} tone="sun" />
        <StatTile label="اتحوّل للعملاء" value={fmtPlanMoney(v.paid)} icon={Banknote} tone="success" />
        <StatTile label="نصيب دروس" value={fmtPlanMoney(v.platformShare)} icon={Percent} tone="brand" />
        <StatTile label="طلبات مفتوحة" value={fmtNum(v.openRequests)} icon={CircleDollarSign} tone={v.openRequests ? 'danger' : 'mint'} />
      </div>
      <Notice tone="info"><span className="font-normal">الأرقام من مبيعات الكورسات اللي دروس استلمت فلوسها. كل بيعة بتتحجز <b>{fmtNum(v.holdDays)} يوم</b> وبعدها تبقى متاحة للتحويل.</span></Notice>

      <FilterBar search={{ value: q, onChange: setQ, label: 'ابحث باسم العميل', placeholder: 'اسم المدرس أو السنتر' }} active={Boolean(q)} onClear={() => setQ('')} count={`${fmtNum(rows.length)} عميل`} />
      <DataTable caption="أرصدة المدرسين والسناتر" columns={OWNER_COLUMNS} rows={rows} rowKey={(r) => r.ownerId} loading={view.loading} minWidth="min-w-[900px]" topic={q ? 'search' : 'payments'}
        rowActions={ownerActions} actionsLabel={(r) => `خيارات ${r.ownerName}`} empty={q ? { title: 'مفيش عميل بالاسم ده' } : { title: 'لسه مفيش مبيعات تتسوّى', hint: 'أول ما كورس يتباع نصيب صاحبه هيظهر هنا.' }} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title">التحويلات</h3>
        <FilterChips label="حالة التحويل" value={tab} onChange={setTab} options={PAYOUT_TABS.map((t) => ({ value: t.key, label: t.label }))} />
      </div>
      <DataTable caption="تحويلات التسوية" columns={PAYOUT_COLUMNS} rows={payoutsInTab(payouts.data, tab)} loading={payouts.loading} error={payouts.error} onRetry={payouts.reload} topic="payments"
        rowActions={payoutActions} actionsLabel={(p) => `خيارات ${p.number}`} empty={{ title: 'مفيش تحويلات هنا' }} />

      {dialog?.name === 'transfer' && <TransferDialog {...shared} target={dialog} onConfirm={(body) => act.run(dialog.request ? `/admin/settlement-payouts/${dialog.request.id}/transfer` : '/admin/settlement-payouts', body)} />}
      {dialog?.name === 'adjust' && <AdjustDialog {...shared} owner={dialog.owner} onConfirm={(body) => act.run('/admin/settlement-adjustments', body)} />}
      {dialog?.name === 'reconcile' && (
        <ConfirmDialog {...shared} tone="brand" title="التحويل ظاهر في كشف الحساب؟" confirmLabel="أيوه، طابقته" onConfirm={() => act.run(`${payoutUrl}/reconcile`)}>
          <p><bdi>{fmtPlanMoney(dialog.payout.amount)}</bdi> لـ {dialog.payout.ownerName}، رقم العملية <bdi dir="ltr" className="font-mono">{dialog.payout.reference}</bdi>.</p>
        </ConfirmDialog>
      )}
      {['dispute', 'cancel'].includes(dialog?.name) && (
        <ReasonDialog {...shared} title={dialog.name === 'cancel' ? 'تلغي التسوية دي؟' : 'إيه المشكلة في التحويل؟'} label="السبب (العميل بيشوفه)" missing="اكتب السبب."
          confirmLabel={dialog.name === 'cancel' ? 'الغي التسوية' : 'افتح مراجعة'} onConfirm={(reason) => act.run(`${payoutUrl}/${dialog.name}`, { reason })}>
          {dialog.name === 'cancel' && <p>الغيها بس لو الفلوس ما وصلتش للعميل. المبلغ هيرجع لرصيده المتاح.</p>}
        </ReasonDialog>
      )}
    </div>
  )
}
