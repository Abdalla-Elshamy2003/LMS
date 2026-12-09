import { Gift, Layers } from 'lucide-react'
import { BONUS_RULE, planPriceLabel, storageShort, teachersLabel } from '../plans'
import { SOURCE_LABEL, UNAVAILABLE, studentsFit, teachersFit } from '../applications'
import { SectionCard, StatusChip, Unavailable } from './ApplicationPrimitives'

const FIT = {
  within: { label: 'داخل الحد', tone: 'emerald' },
  over: { label: 'فوق الحد', tone: 'amber' },
}

function UsageTile({ label, value, limit, fit }) {
  return (
    <div className="rounded-2xl border border-ink-100 p-4">
      <p className="text-xs text-ink-400">{label}</p>
      <p className="mt-1 text-xl font-black text-ink-800">{value ?? <Unavailable />}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-400">
        {limit != null && <span>الحد في الخطة: {limit}</span>}
        {fit && <StatusChip tone={FIT[fit].tone}>{FIT[fit].label}</StatusChip>}
      </div>
    </div>
  )
}

/**
 * The requested plan against the applicant's own numbers. The plan is the catalogue entry named in the request
 * (price and limits come from plans.js, never from the message); the usage figures are the applicant's and are
 * labelled as such. An edited or missing summary shows unavailable values.
 */
export default function ApplicationPlanSummary({ application }) {
  const { plan, expectedStudents, expectedTeachers } = application
  const limits = plan && !plan.custom
  return (
    <SectionCard icon={Layers} title="الخطة والاستخدام المتوقع" aside={<span className="text-xs text-ink-400">{SOURCE_LABEL}</span>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
          <p className="text-xs text-ink-500">الخطة المختارة</p>
          {plan ? (
            <>
              <p className="mt-1 text-xl font-black text-brand-800"><span dir="ltr">{plan.name}</span></p>
              <p className="text-sm font-bold text-ink-700">{planPriceLabel(plan)}</p>
              {limits && <p className="mt-1 text-xs text-ink-500">{teachersLabel(plan.teacherLimit)} · {plan.studentLimit} طالب نشط · <span dir="ltr">{storageShort(plan)}</span></p>}
              {plan.custom && <p className="mt-1 text-xs text-ink-500">الحدود والسعر بالاتفاق مع فريق دروس.</p>}
            </>
          ) : (
            <p className="mt-1 text-sm font-bold text-ink-500">{UNAVAILABLE} — ملخص الخطة في الرسالة ناقص أو اتعدّل، فمش هنخمّنها.</p>
          )}
        </div>
        <UsageTile label="طلاب متوقعون" value={expectedStudents} limit={limits ? plan.studentLimit : null} fit={studentsFit(plan, expectedStudents)} />
        <UsageTile label="مدرسون متوقعون" value={expectedTeachers} limit={limits ? plan.teacherLimit : null} fit={teachersFit(plan, expectedTeachers)} />
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs text-ink-500">
        <Gift size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
        <span>{BONUS_RULE} — قاعدة الكتالوج، وبتتطبق بعد تأكيد الدفع فقط. نوع المؤسسة لا يحدّد الخطة.</span>
      </p>
    </SectionCard>
  )
}
