import { useEffect, useState } from 'react'
import { EyeOff, Lock, RotateCcw } from 'lucide-react'
import { Modal } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { fmtPlanMoney } from '../plans'
import { CLOSURE_OPEN_QUESTIONS, COURSE_CLOSURE_CAPABILITIES, REFUND_WINDOW_LABEL, closurePreview, refundEligibility } from '../courseClosure'
import { StatusChip, Unavailable } from './ApplicationPrimitives'

const money = (n) => (n == null ? <Unavailable /> : <span dir="ltr">{fmtPlanMoney(n)}</span>)

function Stat({ label, value, tone = 'ink' }) {
  const look = tone === 'rose' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-ink-100 bg-ink-50 text-ink-800'
  return (
    <div className={`rounded-2xl border p-4 ${look}`}>
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-1 text-xl font-black">{value ?? <Unavailable />}</p>
    </div>
  )
}

/** The server's per-student preview. Eligibility, dates and amounts are shown as sent, never derived. */
function StudentsTable({ students }) {
  if (students.length === 0) return <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">مفيش طلاب مشتركين في الكورس ده.</p>
  return (
    <div className="overflow-x-auto rounded-2xl border border-ink-100">
      <table className="w-full text-sm">
        <thead className="bg-ink-50 text-xs text-ink-400">
          <tr><th className="px-3 py-2 text-right font-bold">الطالب</th><th className="px-3 py-2 text-right font-bold">تاريخ الاشتراك</th><th className="px-3 py-2 text-right font-bold">المدفوع</th><th className="px-3 py-2 text-right font-bold">الاسترداد</th></tr>
        </thead>
        <tbody>
          {students.map((s, i) => {
            const eligibility = refundEligibility(s.eligibility)
            return (
              <tr key={s.id ?? i} className={`border-t border-ink-50 ${eligibility && s.eligibility !== 'ELIGIBLE' ? 'text-ink-400' : 'text-ink-700'}`}>
                <td className="px-3 py-2 font-bold">{s.name || <Unavailable />}</td>
                <td className="px-3 py-2">{s.subscribedAt ? fmtDate(s.subscribedAt) : <Unavailable />}</td>
                <td className="px-3 py-2">{money(s.paid)}</td>
                <td className="px-3 py-2">{eligibility ? <StatusChip tone={eligibility.tone}>{eligibility.label}</StatusChip> : <Unavailable />}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/**
 * «إغلاق الكورس» (design 20), opened from a teacher's own course menu. It explains the agreed refund rule (students
 * who subscribed within the last month before closure are refunded, the amount is deducted from the teacher's sales
 * balance) and shows the server's preview when there is one. Until the closure and refund workflow exists on the
 * server, the preview reads "غير متاح", no count or amount is computed here, and the final action stays disabled.
 * `onHideInstead` is the page's existing hide action, offered as the reversible alternative.
 */
export default function CloseCourseModal({ course, onClose, onHideInstead, preview = null }) {
  const [ack, setAck] = useState(false)
  useEffect(() => { if (!course) setAck(false) }, [course])
  const p = closurePreview(preview)
  const canClose = COURSE_CLOSURE_CAPABILITIES.canClose && ack
  const counts = p?.eligibleCount != null && p?.totalCount != null ? <span dir="ltr">{p.eligibleCount} من {p.totalCount}</span> : null
  return (
    <Modal open={!!course} onClose={onClose} wide title={<>إغلاق كورس «{course?.title}»</>}>
      <div className="space-y-4 text-sm leading-7 text-ink-600">
        <p>
          إغلاق الكورس بيوقف الاشتراك فيه. <b className="text-ink-800">{REFUND_WINDOW_LABEL}</b>{p?.windowStart && <> (من {fmtDate(p.windowStart)})</>} هيترد لهم
          فلوسهم، والمبلغ هيتخصم من رصيدك في «التسويات والأرباح». الطلاب الأقدم من كده مش هيترد لهم.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="هيترد لهم" value={counts && <>{counts} طالب</>} />
          <Stat label="إجمالي المسترد للطلاب" value={p?.refundTotal == null ? null : money(p.refundTotal)} />
          <Stat label="هيتخصم من رصيدك" value={p?.balanceDeduction == null ? null : <>− {money(p.balanceDeduction)}</>} tone="rose" />
        </div>
        {p?.students
          ? <StudentsTable students={p.students} />
          : <p className="rounded-2xl bg-ink-50 p-4 text-center text-ink-500">قائمة الطلاب والمبالغ بيحسبها الخادم وقت الإغلاق، ومش متاحة حالياً.</p>}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p className="font-bold">قواعد لسه بتتحسم مع فريق الباك قبل تفعيل الإغلاق:</p>
          <ul className="mt-1 list-inside list-disc text-xs leading-6">
            {CLOSURE_OPEN_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
          </ul>
        </div>
        <label className="flex items-start gap-2 rounded-2xl bg-ink-50 p-3 text-xs font-bold text-ink-700">
          <input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          فاهم إن المبلغ المسترد هيتخصم من رصيدي في «التسويات والأرباح»، وإن الإغلاق مش هيترجع فيه.
        </label>
        <p className="flex items-start gap-1.5 text-xs text-ink-400"><Lock size={12} className="mt-1 shrink-0" aria-hidden="true" /> {COURSE_CLOSURE_CAPABILITIES.reason}.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
          {onHideInstead && <button type="button" className="btn-soft" onClick={onHideInstead}><EyeOff size={16} aria-hidden="true" /> اخفيه بدل ما تقفله</button>}
          <button type="button" disabled={!canClose} aria-disabled={!canClose} title={COURSE_CLOSURE_CAPABILITIES.reason}
            className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-4 py-2.5 font-bold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50">
            <RotateCcw size={16} aria-hidden="true" /> اقفل الكورس ورجّع الفلوس
          </button>
        </div>
      </div>
    </Modal>
  )
}
