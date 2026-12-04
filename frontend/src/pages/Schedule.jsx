import { useState } from 'react'
import { AlertTriangle, BookOpen, CalendarDays, ClipboardList, Clock3, LayoutGrid, List, Plus } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { EmptyState, Resource, Section, Skeleton, StatTile } from '../components/ui'
import { DAYS, SCHEDULE_MANAGERS, countConflicts, isUpcoming, localTime, nextOccurrence } from '../features/learning/schedule/schedule.config'
import { SlotList, WeekBoard } from '../features/learning/schedule/WeekBoard'
import AgendaList from '../features/learning/schedule/AgendaList'
import SlotFormModal from '../features/learning/schedule/SlotFormModal'
import PageHero from '../components/shell/PageHero'

const VIEWS = [
  { key: 'week', label: 'عرض أسبوعي', icon: LayoutGrid },
  { key: 'list', label: 'عرض قائمة', icon: List },
]
const text = (value) => () => value

function ScheduleSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
      </div>
      <Skeleton className="h-80 w-full rounded-3xl" />
    </div>
  )
}

export default function Schedule() {
  const { user } = useAuth()
  const manage = SCHEDULE_MANAGERS.includes(user.role)
  const schedule = useResource('/schedule')
  const [subject, setSubject] = useState('')
  const [view, setView] = useState('week')
  const [modal, setModal] = useState(null)

  return (
    <div className="space-y-6">
      <PageHero title="أسبوعك الدراسي، واضح من أول نظرة."
        description="اختار المادة وشوف حصصك، مواعيد التسليم والاختبارات في مكان واحد. الجدول بيتحدّث تلقائياً مع المواد المسجّل فيها."
        actions={manage && (
          <button type="button" onClick={() => setModal({})} className="btn-primary">
            <Plus size={17} aria-hidden="true" /> إضافة موعد
          </button>
        )} />
      <Resource resource={schedule} skeleton={<ScheduleSkeleton />}>
        {(data) => {
          const slots = data.slots.filter((s) => !subject || s.subject === subject)
          const agenda = data.agenda.filter((a) => !subject || a.subject === subject).filter(isUpcoming).slice(0, 8)
          const next = nextOccurrence(slots)
          const today = slots.filter((s) => s.dayOfWeek === new Date().getDay())
          const conflicts = countConflicts(slots)
          return (
            <div className="space-y-6">

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile icon={Clock3} tone="brand" label="أقرب حصة" format={text(next ? DAYS[next.dayOfWeek] : '—')}
                  hint={next ? `${localTime(next.startTime)} · ${next.subject}` : 'لا توجد مواعيد'} />
                <StatTile icon={BookOpen} tone="mint" label="مواد هذا الأسبوع" value={new Set(slots.map((s) => s.subject)).size}
                  hint={`${slots.length} حصة منظمة`} />
                <StatTile icon={CalendarDays} tone="grape" label="حصص اليوم" value={today.length}
                  hint={today.length ? today.map((s) => s.subject).join('، ') : 'يوم خفيف للمراجعة'} />
                <StatTile icon={conflicts ? AlertTriangle : ClipboardList} tone={conflicts ? 'danger' : 'sun'} label="المهام القادمة" value={agenda.length}
                  hint={conflicts ? `${conflicts} تعارض يحتاج مراجعة` : 'جدولك بدون تعارضات'} />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select aria-label="اختر المادة" className="input w-full sm:w-56" value={subject} onChange={(e) => setSubject(e.target.value)}>
                  <option value="">كل المواد</option>
                  {data.subjects.map((s) => <option key={s}>{s}</option>)}
                </select>
                <div role="group" aria-label="طريقة العرض" className="flex rounded-full bg-ink-100 p-1">
                  {VIEWS.map(({ key, label, icon: Icon }) => (
                    <button key={key} type="button" aria-label={label} aria-pressed={view === key} onClick={() => setView(key)}
                      className={`grid h-11 w-11 place-items-center rounded-full transition ${view === key ? 'bg-white text-brand-700' : 'text-ink-500 hover:text-ink-900'}`}>
                      <Icon size={18} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <p className="text-xs text-ink-500">المواعيد بتوقيت القاهرة</p>
              </div>

              {view === 'week'
                ? <WeekBoard slots={slots} manage={manage} onEdit={setModal} />
                : <SlotList slots={slots} manage={manage} onEdit={setModal} />}

              <Section title="التسليمات والاختبارات القادمة">
                {agenda.length
                  ? <AgendaList items={agenda} columns />
                  : <EmptyState compact topic="exams" title="لا توجد تسليمات أو اختبارات قادمة" hint="استغل الوقت للمراجعة والتقدّم في دروسك." />}
              </Section>

              {modal && (
                <SlotFormModal slot={modal.id ? modal : null} onClose={() => setModal(null)}
                  onSaved={() => { setModal(null); schedule.reload() }} />
              )}
            </div>
          )
        }}
      </Resource>
    </div>
  )
}
