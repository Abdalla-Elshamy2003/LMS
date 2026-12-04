import { Link } from 'react-router-dom'
import { ShieldCheck, Users } from 'lucide-react'
import { EmptyState, ProgressBar, Tag } from '../../components/ui'

const WATCH_COLUMNS = ['الحساب', 'جلسات', 'عناوين IP', 'أجهزة', 'دقائق', 'آخر مشاهدة']
const when = (iso) => new Date(iso).toLocaleString('ar-EG')

/** Who watched the protected videos, from how many devices and addresses; shared accounts are flagged by the server. */
function WatchLog({ rows }) {
  return (
    <section className="rounded-2xl border border-ink-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-900"><ShieldCheck size={16} className="text-brand-600" aria-hidden="true" /> سجل مشاهدة الفيديوهات المحمية</h4>
        <span className="text-xs text-ink-500">جهاز واحد لكل حساب في نفس الوقت · يُرصد الحساب المشترك</span>
      </div>
      {!rows.length ? (
        <p className="mt-3 text-sm text-ink-500">لم يشاهد أحد فيديوهات هذا الكورس بعد.</p>
      ) : (
        <div className="mt-3 overflow-x-auto" role="region" aria-label="سجل مشاهدة الفيديوهات المحمية" tabIndex={0}>
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-start text-xs text-ink-500">{WATCH_COLUMNS.map((c) => <th key={c} scope="col" className="pb-2 text-start font-semibold">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((w) => (
                <tr key={w.userId} className={w.flagged ? 'bg-rose-50' : ''}>
                  <th scope="row" className="py-2 pe-2 text-start font-bold text-ink-900">{w.name}{w.flagged && <Tag tone="danger" className="ms-2">مشاركة محتملة</Tag>}</th>
                  <td className="py-2">{w.sessions}{w.replaced > 0 && <span className="text-ink-500"> · استُبدل {w.replaced}</span>}</td>
                  <td className="py-2" title={w.ips.join(', ')}>{w.distinctIps}</td>
                  <td className="py-2">{w.distinctDevices}</td>
                  <td className="py-2">{w.watchedMinutes}</td>
                  <td className="py-2 text-ink-600">{w.lastSeen ? when(w.lastSeen) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default function LessonLearners({ learners, lessonCount, watchLog }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-500">التقدّم في الكورس بالكامل. الإكمال يشمل ما يحدده الطالب يدوياً وما يُحفظ عند انتهاء فيديو الدرس.</p>
      {learners.length ? (
        <ul className="space-y-3">
          {learners.map((l) => (
            <li key={l.studentId} className="rounded-2xl border border-ink-200 p-4">
              <div className="mb-2 flex justify-between gap-3">
                <Link to={`/app/students/${l.studentId}`} className="text-sm font-bold text-ink-900 hover:text-brand-700">{l.name}</Link>
                <b className="shrink-0 text-xs text-brand-700">{l.completed} / {lessonCount} درس</b>
              </div>
              <ProgressBar value={lessonCount ? (l.completed / lessonCount) * 100 : 0} label={`تقدّم ${l.name}`} />
              <p className="mt-2 text-xs text-ink-500">{l.lastActivity ? `آخر نشاط: ${when(l.lastActivity)}` : 'لم يبدأ الدروس بعد'}</p>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={Users} title="لا يوجد طلاب مسجّلون بعد" />}
      <WatchLog rows={watchLog} />
    </div>
  )
}
