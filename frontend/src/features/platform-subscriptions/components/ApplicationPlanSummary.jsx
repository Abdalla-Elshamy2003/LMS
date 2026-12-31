import { Layers } from 'lucide-react'
import { extraStudentLabel, planPriceLabel, storageShort, studentsLabel, teachersLabel, toPlan } from '../plans'
import { Field, SectionCard, Unavailable } from './ApplicationPrimitives'

/**
 * The plan as it was sold: name and price come from the application's own snapshot, limits from the plan's terms.
 * What the applicant expects is shown in their words and never judged against a limit, since it is free text.
 */
export default function ApplicationPlanSummary({ application }) {
  const { plan: snapshot, planTerms, availability } = application
  const incomplete = availability === 'LEGACY_INCOMPLETE' || !planTerms
  const plan = toPlan({ ...snapshot, catalogue: { terms: planTerms } })
  return (
    <SectionCard icon={Layers} title="الخطة والاستخدام المتوقع" aside={<span className="text-xs text-ink-500">نسخة الخطة وقت التقديم</span>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-brand-50 p-4">
          <p className="text-xs text-ink-500">الخطة المختارة</p>
          <p className="mt-1 font-display text-xl font-bold text-brand-800"><bdi>{snapshot.name}</bdi></p>
          <p className="text-sm font-bold text-ink-700">{planPriceLabel(plan)}</p>
        </div>
        <div className="rounded-xl bg-ink-50 p-4"><Field label="طلاب متوقعون (كما كتبها المتقدم)" value={application.expectedStudents && <bdi>{application.expectedStudents}</bdi>} /></div>
        <div className="rounded-xl bg-ink-50 p-4"><Field label="مدرسون متوقعون (كما كتبها المتقدم)" value={application.expectedTeachers && <bdi>{application.expectedTeachers}</bdi>} /></div>
      </div>
      {incomplete ? <p className="mt-3 text-xs text-ink-600">شروط الخطة وحدودها <Unavailable />.</p> : (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="حد المدرسين" value={teachersLabel(plan.teacherLimit)} />
          <Field label="حد الطلاب" value={studentsLabel(plan.studentLimit)} />
          <Field label="التخزين" value={<bdi>{storageShort(plan)}</bdi>} />
          <Field label="الطالب الإضافي" value={extraStudentLabel(plan)} />
        </div>
      )}
    </SectionCard>
  )
}
