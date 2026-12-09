import { useState } from 'react'
import { Building2, Link2, Lock, Search, Send } from 'lucide-react'
import { Avatar } from '../../../components/ui'
import { CENTER_MEMBERSHIP_CAPABILITIES, isEgyptianMobile, normalizeMobile, seatState, teacherLookupState } from '../membership'
import { StatusChip } from './ApplicationPrimitives'

/** The public card the server returned for the mobile: name, subject, and the centers the teacher chose to show. */
function TeacherCard({ teacher }) {
  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-4">
      <div className="flex items-start gap-3">
        <Avatar name={teacher.name} size={44} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-extrabold text-ink-800">{teacher.name} <StatusChip tone="emerald">حساب مدرس على دروس</StatusChip></p>
          {(teacher.subject || teacher.stage) && <p className="mt-0.5 text-xs text-ink-500">{[teacher.subject, teacher.stage].filter(Boolean).join(' · ')}</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-600">
        <span className="inline-flex items-center gap-1 font-bold"><Building2 size={13} aria-hidden="true" /> بيدرّس حالياً في:</span>
        <StatusChip tone="brand">أكاديميته على دروس</StatusChip>
        {Array.isArray(teacher.centers) && teacher.centers.map((c) => <StatusChip key={c.id ?? c.name}>{c.name}</StatusChip>)}
      </div>
    </div>
  )
}

/**
 * «مدرس موجود على دروس» (design 23): the second tab of the center's add-teacher dialog. The admin enters the
 * teacher's registered mobile; the server (once the authorised lookup exists) answers with that teacher's public
 * card only; the admin sets the subject and the center's share, and sends a membership request the teacher must
 * accept from their own account. Today there is no lookup or request endpoint, so the search and the request are
 * disabled, `lookup` and `seats` are null, and nothing is typed into any request. No seat is counted here.
 */
export default function ExistingTeacherRequestForm({ lookup = null, seats = null }) {
  const [phone, setPhone] = useState('')
  const [subject, setSubject] = useState('')
  const [percent, setPercent] = useState(0)
  const normalized = normalizeMobile(phone)
  const valid = isEgyptianMobile(normalized)
  const found = teacherLookupState(lookup)
  const seat = seatState(seats)
  const { canSearchTeachers, canRequestMembership, reason } = CENTER_MEMBERSHIP_CAPABILITIES
  const canSend = canRequestMembership && found?.found && subject.trim()
  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-4" aria-describedby="existing-teacher-note">
      <div>
        <label className="label" htmlFor="t-existing-phone">موبايل المدرس المسجّل على دروس</label>
        <div className="flex gap-2">
          <input id="t-existing-phone" dir="ltr" inputMode="tel" autoComplete="off" className="input" value={phone} onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx" aria-invalid={phone ? !valid : undefined} aria-describedby="t-existing-phone-hint" />
          <button type="button" className="btn-soft shrink-0" disabled={!canSearchTeachers || !valid} title={canSearchTeachers ? undefined : reason} aria-label="ابحث عن المدرس">
            <Search size={16} aria-hidden="true" /> بحث
          </button>
        </div>
        <p id="t-existing-phone-hint" className={`mt-1 text-xs ${phone && !valid ? 'font-bold text-rose-600' : 'text-ink-400'}`}>
          {phone && !valid ? 'اكتب رقم موبايل مصري صحيح: 11 رقم يبدأ بـ 01.' : 'البحث بالرقم المسجّل في حساب المدرس بالظبط؛ مفيش قائمة مدرسين للتصفح.'}
        </p>
      </div>

      {found?.found && <TeacherCard teacher={found.teacher} />}
      {found && !found.found && <p role="status" className="rounded-2xl bg-ink-50 p-3 text-sm text-ink-600">مفيش حساب مدرس على دروس بالرقم ده.</p>}
      {!found && <p role="status" className="rounded-2xl bg-ink-50 p-3 text-xs text-ink-500">نتيجة البحث بتيجي من الخادم بعد ربط الواجهة الخلفية، وبتعرض بيانات المدرس العامة بس.</p>}

      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="t-existing-subject">المادة في سنترك</label><input id="t-existing-subject" className="input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="الفيزياء" /></div>
        <div>
          <label className="label" htmlFor="t-existing-pct">نسبة السنتر من الحصة ٪</label>
          <input id="t-existing-pct" type="number" min="0" max="100" className="input" value={percent} onChange={(e) => setPercent(e.target.value)} />
        </div>
      </div>

      <p id="existing-teacher-note" className="flex items-start gap-2 rounded-2xl bg-sky-50 px-4 py-3 text-xs leading-6 text-sky-800">
        <Link2 size={14} className="mt-1 shrink-0" aria-hidden="true" />
        هيوصل للمدرس طلب انضمام يوافق عليه من حسابه، وبعدها يظهر في سنترك. طلابه ومجموعاته في السناتر التانية مش هتظهر لك.
      </p>
      <p className="flex flex-wrap items-center gap-2 text-xs text-ink-600">
        <StatusChip tone="amber">مقعد</StatusChip>
        {seat
          ? <span>هيتحسب مقعد في خطة سنترك بعد الموافقة — المستخدم حالياً <span dir="ltr">{seat.used} / {seat.limit}</span>.</span>
          : <span>هيتحسب مقعد في خطة سنترك بعد موافقة المدرس. عدد المقاعد المتاح غير متاح حالياً.</span>}
      </p>
      <p className="flex items-center gap-1.5 text-xs text-ink-400"><Lock size={12} aria-hidden="true" /> إرسال الطلب {reason}.</p>
      <button type="submit" disabled={!canSend} aria-disabled={!canSend} title={canRequestMembership ? undefined : reason} className="btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">
        <Send size={16} aria-hidden="true" /> ابعت طلب الانضمام
      </button>
    </form>
  )
}
