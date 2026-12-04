import { Sparkles } from 'lucide-react'
import api from '../../lib/api'
import { Section } from '../../components/ui'
import { PendingButton } from '../_shared'
import QuickLinks from './QuickLinks'
import { useFlashAction } from './useFlash'

const seedMessage = (d) => (d.teachersCreated || d.membersLinked
  ? `اتضاف ${d.teachersCreated} مدرسين و${d.coursesCreated} كورس للباقة، واترّبط ${d.membersLinked} مدرس بيها`
  : 'المحتوى التجريبي موجود بالفعل — مفيش حاجة جديدة اتضافت')

export default function ToolsTab({ say, fail }) {
  const seed = useFlashAction(() => api.post('/admin/demo/package-content'), {
    fail, fallback: 'تعذّر إضافة المحتوى التجريبي', onSuccess: (data) => say(seedMessage(data)),
  })
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Section title="محتوى تجريبي لباقة التفوّق">
        <p className="max-w-prose text-sm leading-7 text-ink-600">بيعمل مساحة لكل مدرس من الخمسة (بصورهم)، و٦ كورسات فيديو تجريبية لكل مدرس بالسنة الدراسية والوصف والسعر، ويربطهم بالباقة. آمن لو اتضغط أكتر من مرة، ومبيحطش أرقام دفع — حطها إنت من «الباقات وأسعارها».</p>
        <PendingButton type="button" pending={seed.pending} icon={Sparkles} onClick={() => seed.run()} className="btn-primary mt-5">أضف المحتوى التجريبي</PendingButton>
      </Section>
      <QuickLinks />
    </div>
  )
}
