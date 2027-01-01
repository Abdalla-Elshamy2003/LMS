import { useState } from 'react'
import { fmtMoney } from '../lib/format'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { Notice } from '../features/_shared'
import CampaignForm from '../features/campaigns/CampaignForm'
import CampaignHistory from '../features/campaigns/CampaignHistory'
import CourseDiscount from '../features/campaigns/CourseDiscount'
import { blankCampaign } from '../features/campaigns/campaigns.config'
import PageHero from '../components/shell/PageHero'

export default function Campaigns() {
  const { user } = useAuth()
  // Support sends announcements but may not change a price (the server refuses it).
  const discounts = user.role !== 'SUPPORT'
  const campaigns = useResource('/communication/announcements')
  const courses = useResource(discounts ? '/courses?editable=true' : null, { initial: [] })
  const [form, setForm] = useState(blankCampaign)

  const replaceCourse = (course) => courses.setData((list) => list.map((c) => (c.id === course.id ? course : c)))
  // A fresh discount drafts its own announcement for the students.
  const draftDiscount = (course, percent) => setForm((f) => ({
    ...f,
    audience: 'STUDENTS',
    title: `خصم ${percent}% على كورس ${course.title}`,
    body: `عرض خاص لفترة محدودة! اشترك الآن في كورس "${course.title}" بسعر ${fmtMoney(course.finalPrice)} بدلاً من ${fmtMoney(course.price)}.`,
  }))

  return (
    <>
      <PageHero />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Notice tone="warning" className="lg:col-span-5">{courses.error && 'تعذّر تحميل الكورسات، فالخصومات مش متاحة دلوقتي.'}</Notice>
        {discounts && <CourseDiscount courses={courses.data} onChanged={replaceCourse} onApplied={draftDiscount} />}
        <CampaignForm form={form} setForm={setForm} onSent={campaigns.reload} />
        <CampaignHistory campaigns={campaigns} />
      </div>
    </>
  )
}
