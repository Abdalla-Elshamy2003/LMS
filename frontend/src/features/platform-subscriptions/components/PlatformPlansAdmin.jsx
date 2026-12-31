import { useCallback, useState } from 'react'
import { Eye, ListChecks, Plus, Send } from 'lucide-react'
import api from '../../../lib/api'
import { httpStatus } from '../../../lib/apiError'
import { useAction, useResource } from '../../../hooks/useResource'
import { fmtDateTime } from '../../../lib/format'
import { ErrorState, Modal, PageLoader, Tag } from '../../../components/ui'
import { DataTable, Notice, PendingButton } from '../../_shared'
import { APPLICANT_TYPES } from '../applicationFlow'
import { extraStudentLabel, planPriceLabel, storageShort, studentsLabel, teachersLabel, toPlan } from '../plans'
import { planAdminError } from '../planDraft'
import { Field } from './ApplicationPrimitives'
import PlanDraftModal from './PlanDraftModal'

const PLANS_URL = '/platform/admin/plans'
const AVAILABILITY = {
  DRAFT: { label: 'مسودة', tone: 'neutral' },
  PUBLISHED: { label: 'منشورة', tone: 'success' },
  NOT_EFFECTIVE: { label: 'منشورة، لسه ما بدأتش', tone: 'warning' },
  LEGACY_INCOMPLETE: { label: 'منشورة، شروطها ناقصة', tone: 'warning' },
}
const toAdminPlan = (row) => ({ ...toPlan(row), published: row.published, effectiveAt: row.catalogue?.terms?.effectiveAt || null })

/** Puts Arabic wording where useAction reads the message from. */
const worded = (request) => request.catch((err) => {
  const status = httpStatus(err)
  throw Object.assign(new Error('plan request refused'), { response: { status, data: { message: planAdminError(status, err.response?.data?.message) } } })
})

function Availability({ plan }) {
  const a = AVAILABILITY[plan.availability] || { label: plan.availability, tone: 'neutral' }
  return <Tag tone={a.tone}>{a.label}</Tag>
}

const COLUMNS = [
  { key: 'name', header: 'الخطة', primary: true, cell: (p) => <><bdi className="block font-semibold text-ink-900">{p.name}</bdi><bdi dir="ltr" className="text-xs text-ink-500">{p.code}</bdi></> },
  { key: 'price', header: 'السعر', cell: planPriceLabel },
  { key: 'teachers', header: 'المدرسين', cell: (p) => teachersLabel(p.teacherLimit) },
  { key: 'students', header: 'الطلاب', cell: (p) => studentsLabel(p.studentLimit) },
  { key: 'storage', header: 'التخزين', cell: (p) => <bdi>{storageShort(p)}</bdi> },
  { key: 'state', header: 'الحالة', cell: (p) => <Availability plan={p} /> },
]

/** One plan read fresh by id, and publishing it, which is confirmed here because it cannot be undone. */
function PlanDetails({ id, onClose, onPublished }) {
  const resource = useResource(`${PLANS_URL}/${id}`, { select: toAdminPlan })
  const [confirming, setConfirming] = useState(false)
  const publish = useAction(useCallback(() => worded(api.post(`${PLANS_URL}/${id}/publish`)), [id]), { onSuccess: onPublished })
  const plan = resource.data
  const footer = (
    <>
      <button type="button" className="btn-ghost" onClick={confirming ? () => setConfirming(false) : onClose}>{confirming ? 'رجوع' : 'إغلاق'}</button>
      {plan && !plan.published && (confirming
        ? <PendingButton type="button" icon={Send} pending={publish.pending} onClick={() => publish.run()}>تأكيد النشر</PendingButton>
        : <button type="button" className="btn-primary" onClick={() => setConfirming(true)}><Send size={16} aria-hidden="true" /> نشر الخطة</button>)}
    </>
  )
  return (
    <Modal open onClose={onClose} icon={ListChecks} title={plan ? <bdi>{plan.name}</bdi> : 'تفاصيل الخطة'} footer={footer}>
      {!plan ? (resource.loading ? <PageLoader /> : <ErrorState message={planAdminError(resource.status)} onRetry={resource.reload} />) : (
        <div className="space-y-4">
          <Notice tone="danger">{publish.error}</Notice>
          {confirming && <Notice tone="warning">بعد النشر الخطة هتظهر لكل الزوار، ومش هينفع تتعدل أو تتحذف أو تتوقف من هنا.</Notice>}
          <Availability plan={plan} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="الكود" value={<bdi dir="ltr">{plan.code}</bdi>} />
            <Field label="مفتاح الرابط" value={<bdi dir="ltr">{plan.key}</bdi>} />
            <Field label="السعر" value={planPriceLabel(plan)} />
            <Field label="متاحة لمين" value={plan.accountTypes && APPLICANT_TYPES.filter((t) => plan.accountTypes.includes(t.key)).map((t) => t.label).join('، ')} />
            <Field label="المدرسين" value={teachersLabel(plan.teacherLimit)} />
            <Field label="الطلاب" value={studentsLabel(plan.studentLimit)} />
            <Field label="التخزين" value={<bdi>{storageShort(plan)}</bdi>} />
            <Field label="الطالب الإضافي" value={extraStudentLabel(plan)} />
            <Field label="تبدأ من" value={plan.effectiveAt && fmtDateTime(plan.effectiveAt)} />
          </div>
        </div>
      )}
    </Modal>
  )
}

/**
 * Control Center «خطط المنصة»: the rental catalogue visitors see. Plans are created as drafts and then published;
 * the server offers no edit, delete or unpublish, so none is drawn.
 */
export default function PlatformPlansAdmin({ say }) {
  const plans = useResource(PLANS_URL, { select: (rows) => rows.map(toAdminPlan) })
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState(null)
  const create = useAction(useCallback((body) => worded(api.post(PLANS_URL, body)), []), {
    onSuccess: (row) => { setCreating(false); say(`اتحفظت خطة «${row.name}» كمسودة. افتحها وانشرها عشان تظهر للعملاء.`); plans.reload() },
  })
  const published = (row) => { setOpenId(null); say(`خطة «${row.name}» اتنشرت وبقت ظاهرة في صفحة الأسعار.`); plans.reload() }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm leading-6 text-ink-600">خطط إيجار المنصة للمدرسين والسناتر. المنشور منها هو مصدر الأسعار في الموقع كله.</p>
        <button type="button" className="btn-primary" onClick={() => { create.clearError(); setCreating(true) }}><Plus size={16} aria-hidden="true" /> خطة جديدة</button>
      </div>
      <DataTable caption="خطط المنصة" columns={COLUMNS} rows={plans.data} loading={plans.loading} error={plans.error && planAdminError(plans.status)} onRetry={plans.reload}
        rowActions={(p) => [{ label: p.published ? 'عرض التفاصيل' : 'عرض ونشر', icon: Eye, onClick: () => setOpenId(p.id) }]}
        empty={{ title: 'لا توجد خطط بعد', hint: 'أنشئ أول خطة وانشرها عشان الأسعار تظهر في الموقع.' }} />
      {creating && <PlanDraftModal open onClose={() => setCreating(false)} action={create} />}
      {openId != null && <PlanDetails id={openId} onClose={() => setOpenId(null)} onPublished={published} />}
    </div>
  )
}
