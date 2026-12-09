import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpCircle, Lock, MessageCircle, PauseCircle } from 'lucide-react'
import { Modal } from '../../../components/ui'
import { planByKey, teachersLabel } from '../plans'
import { SUBSCRIPTION_CAPABILITIES, teacherLimitState } from '../subscription'

const LOOK = {
  near: { box: 'border-amber-200 bg-amber-50', text: 'text-amber-900', icon: AlertTriangle },
  full: { box: 'border-rose-200 bg-rose-50', text: 'text-rose-900', icon: Lock },
  over: { box: 'border-rose-300 bg-rose-50', text: 'text-rose-900', icon: Lock },
}

function headline(state) {
  if (state.level === 'near') return `باقي ${state.remaining === 1 ? 'مقعد مدرس واحد' : `${state.remaining} مقاعد مدرسين`} في خطتك`
  if (state.level === 'full') return `وصلت للحد الأقصى: ${teachersLabel(state.limit)}`
  return `تجاوزت حد خطتك: ${state.used} من ${teachersLabel(state.limit)}`
}

/**
 * The center's teacher-seat warning (design 14). `seats` must come from the server's limits endpoint
 * ({ used, limit }); with no data, or with room to spare, nothing renders and the page stays exactly as it was.
 * This never blocks adding a teacher: the server enforces the limit and its error is shown by the existing form.
 * The upgrade action stays disabled until plan changes are integrated.
 */
export default function TeacherLimitNotice({ seats = null, planKey = null }) {
  const [open, setOpen] = useState(false)
  const state = teacherLimitState(seats)
  if (!state || state.level === 'ok') return null
  const plan = planByKey(planKey)
  const look = LOOK[state.level]
  const planText = plan ? <>خطة <span dir="ltr">{plan.name}</span></> : 'خطتك الحالية'
  return (
    <>
      <div role="status" className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${look.box}`}>
        <div className={`flex items-start gap-3 ${look.text}`}>
          <look.icon size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-extrabold">{headline(state)}</p>
            <p className="mt-0.5 text-sm">
              {planText} تسمح بـ {teachersLabel(state.limit)}، والمستخدم حالياً <span dir="ltr">{state.used} / {state.limit}</span>.
              {state.level !== 'near' && ' لإضافة مدرس جديد رقّي خطتك أو تواصل معنا.'}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="btn-soft">
          <ArrowUpCircle size={16} aria-hidden="true" /> عرض خيارات الترقية
        </button>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} wide title="خيارات حد المدرسين">
        <div className="space-y-4">
          <p className="flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            <Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{planText} تسمح بـ {teachersLabel(state.limit)}، والمستخدم حالياً {state.used}.</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-ink-100 p-4">
              <p className="flex items-center gap-2 font-bold text-ink-800"><PauseCircle size={16} aria-hidden="true" /> إيقاف مدرس حالي</p>
              <p className="mt-1 text-sm leading-6 text-ink-500">إيقاف مدرس من زر «إيقاف» في بطاقته بيفضّي مقعده، وملفه ومجموعاته بيفضلوا محفوظين.</p>
            </div>
            <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
              <p className="font-bold text-violet-800" dir="ltr">Enterprise</p>
              <p className="mt-1 text-sm leading-6 text-ink-600">عدد مدرسين مخصص بالاتفاق مع فريق دروس.</p>
            </div>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-ink-400"><Lock size={12} className="mt-0.5 shrink-0" aria-hidden="true" /> ترقية الخطة {SUBSCRIPTION_CAPABILITIES.reason}.</p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost">إغلاق</button>
            <Link to="/contact?plan=enterprise" className="btn-soft"><MessageCircle size={16} aria-hidden="true" /> تواصل بخصوص <span dir="ltr">Enterprise</span></Link>
            <button type="button" disabled={!SUBSCRIPTION_CAPABILITIES.canRequestPlanChange} title={SUBSCRIPTION_CAPABILITIES.reason}
              className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
              <ArrowUpCircle size={16} aria-hidden="true" /> ترقية الخطة
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}
