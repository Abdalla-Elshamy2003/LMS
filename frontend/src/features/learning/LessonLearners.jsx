import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { ProgressBar, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'

const when = (iso) => new Date(iso).toLocaleString('ar-EG')

const WATCH_COLUMNS = [
  {
    key: 'name', header: 'الحساب', primary: true,
    cell: (w) => <span className="font-bold text-ink-900">{w.name}{w.flagged && <Tag tone="danger" className="ms-2">مشاركة محتملة</Tag>}</span>,
  },
  { key: 'sessions', header: 'جلسات', cell: (w) => <>{w.sessions}{w.replaced > 0 && <span className="text-ink-500"> · استُبدل {w.replaced}</span>}</> },
  { key: 'distinctIps', header: 'عناوين IP', cell: (w) => <span title={w.ips.join(', ')}>{w.distinctIps}</span> },
  { key: 'distinctDevices', header: 'أجهزة' },
  { key: 'watchedMinutes', header: 'دقائق' },
  { key: 'lastSeen', header: 'آخر مشاهدة', cell: (w) => <span className="text-ink-600">{w.lastSeen ? when(w.lastSeen) : '—'}</span> },
]

function learnerColumns(lessonCount) {
  return [
    {
      key: 'name', header: 'الطالب', primary: true,
      cell: (l) => <Link to={`/app/students/${l.studentId}`} className="font-bold text-ink-900 hover:text-brand-700">{l.name}</Link>,
    },
    {
      key: 'completed', header: 'التقدّم',
      cell: (l) => (
        <span className="flex min-w-[10rem] items-center gap-3">
          <ProgressBar value={lessonCount ? (l.completed / lessonCount) * 100 : 0} label={`تقدّم ${l.name}`} className="flex-1" />
          <b className="shrink-0 text-xs text-brand-700">{l.completed} / {lessonCount} درس</b>
        </span>
      ),
    },
    { key: 'lastActivity', header: 'آخر نشاط', cell: (l) => <span className="text-xs text-ink-500">{l.lastActivity ? when(l.lastActivity) : 'لم يبدأ الدروس بعد'}</span> },
  ]
}

export default function LessonLearners({ courseId, learners, lessonCount }) {
  const watchLog = useResource(`/learning/courses/${courseId}/watch-log`, { initial: [] })
  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-500">التقدّم في الكورس بالكامل. الإكمال يشمل ما يحدده الطالب يدوياً وما يُحفظ عند انتهاء فيديو الدرس.</p>
      <DataTable caption="تقدّم الطلاب في الكورس" columns={learnerColumns(lessonCount)} rows={learners} rowKey={(l) => l.studentId}
        topic="students" empty={{ title: 'لا يوجد طلاب مسجّلون بعد' }} pageSize={20} maxHeight={null} />

      {/* Who watched the protected videos, from how many devices and addresses; shared accounts are flagged by the server. */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-900"><ShieldCheck size={16} className="text-brand-600" aria-hidden="true" /> سجل مشاهدة الفيديوهات المحمية</h3>
          <span className="text-xs text-ink-500">جهاز واحد لكل حساب في نفس الوقت · يُرصد الحساب المشترك</span>
        </div>
        <DataTable caption="سجل مشاهدة الفيديوهات المحمية" columns={WATCH_COLUMNS} rows={watchLog.data}
          loading={watchLog.loading} error={watchLog.error} onRetry={watchLog.reload} rowKey={(w) => w.userId}
          topic="courses" empty={{ title: 'لم يشاهد أحد فيديوهات هذا الكورس بعد.' }} dense maxHeight={null} />
      </section>
    </div>
  )
}
