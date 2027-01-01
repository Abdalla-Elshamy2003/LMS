import { useState } from 'react'
import { AlertTriangle, BookOpen, CalendarDays, ClipboardList, Clock3, LayoutGrid, List, Plus, Users } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { EmptyState, Resource, Section, Skeleton, StatTile } from '../components/ui'
import { CourseSelect, FilterBar, FilterSelect } from '../features/_shared'
import { fmtNum } from '../lib/format'
import { DAYS, SCHEDULE_MANAGERS, countConflicts, isUpcoming, localTime, nextOccurrence } from '../features/learning/schedule/schedule.config'
import { NO_FILTERS, courseOptions, filterSlots, teacherOptions } from '../features/learning/schedule/scheduleFilters'
import { SlotList, WeekBoard } from '../features/learning/schedule/WeekBoard'
import AgendaList from '../features/learning/schedule/AgendaList'
import EventsSection from '../features/learning/schedule/EventsSection'
import GroupsModal from '../features/learning/schedule/GroupsModal'
import SlotFormModal from '../features/learning/schedule/SlotFormModal'
import PageHero from '../components/shell/PageHero'

const VIEWS = [
  { key: 'week', label: 'عرض أسبوعي', icon: LayoutGrid },
  { key: 'list', label: 'عرض قائمة', icon: List },
]
const DAY_OPTIONS = [{ value: '', label: 'كل الأيام' }, ...DAYS.map((label, i) => ({ value: String(i), label }))]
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

/** The week's figures for whatever is being shown. */
function Figures({ slots, agenda }) {
  const next = nextOccurrence(slots)
  const today = slots.filter((s) => s.dayOfWeek === new Date().getDay())
  const conflicts = countConflicts(slots)
  const names = [...new Set(today.map((s) => s.subject))]
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile icon={Clock3} tone="brand" label="أقرب حصة" format={text(next ? DAYS[next.dayOfWeek] : '—')}
        hint={next ? `${localTime(next.startTime)} · ${next.subject}` : 'لا توجد مواعيد'} />
      <StatTile icon={BookOpen} tone="mint" label="مواد هذا الأسبوع" value={new Set(slots.map((s) => s.subject)).size}
        hint={`${fmtNum(slots.length)} حصة منظمة`} />
      <StatTile icon={CalendarDays} tone="grape" label="حصص اليوم" value={today.length}
        hint={names.length ? `${names.slice(0, 3).join('، ')}${names.length > 3 ? ' وغيرهم' : ''}` : 'يوم خفيف للمراجعة'} />
      <StatTile icon={conflicts ? AlertTriangle : ClipboardList} tone={conflicts ? 'danger' : 'sun'} label="المهام القادمة" value={agenda.length}
        hint={conflicts ? `${fmtNum(conflicts)} تعارض يحتاج مراجعة` : 'جدولك بدون تعارضات'} />
    </div>
  )
}

export default function Schedule() {
  const { user } = useAuth()
  const manage = SCHEDULE_MANAGERS.includes(user.role)
  const canGroup = manage && user.role !== 'CONTENT_MANAGER'
  const schedule = useResource('/schedule')
  const courses = useResource(canGroup ? '/attendance/courses' : null, { initial: [] })
  const [filters, setFilters] = useState(NO_FILTERS)
  const [view, setView] = useState('week')
  const [modal, setModal] = useState(null) // { kind: 'slot' | 'groups', slot }
  const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }))
  const active = Object.values(filters).some(Boolean)

  return (
    <div className="space-y-6">
      <PageHero title="أسبوعك الدراسي، واضح من أول نظرة."
        description="اختار المادة وشوف حصصك، مواعيد التسليم والاختبارات في مكان واحد. الجدول بيتحدّث تلقائياً مع المواد المسجّل فيها."
        actions={manage && (
          <>
            <button type="button" onClick={() => setModal({ kind: 'slot' })} className="btn-primary"><Plus size={17} aria-hidden="true" /> إضافة موعد</button>
            {canGroup && <button type="button" onClick={() => setModal({ kind: 'groups' })} className="btn-soft"><Users size={17} aria-hidden="true" /> المجموعات</button>}
          </>
        )} />
      <Resource resource={schedule} skeleton={<ScheduleSkeleton />}>
        {(data) => {
          const slots = filterSlots(data.slots, filters)
          const agenda = data.agenda.filter((a) => (!filters.subject || a.subject === filters.subject) && (!filters.courseId || String(a.courseId) === filters.courseId)).filter(isUpcoming)
          const teachers = teacherOptions(data.slots)
          const edit = (slot) => setModal({ kind: 'slot', slot })
          return (
            <div className="space-y-6">
              <Figures slots={slots} agenda={agenda} />

              <FilterBar active={active} onClear={() => setFilters(NO_FILTERS)} count={`${fmtNum(slots.length)} حصة`}>
                {teachers.length > 1 && (
                  <FilterSelect label="المدرس" value={filters.teacherId} className="w-full sm:w-auto"
                    onChange={(teacherId) => setFilters((f) => ({ ...f, teacherId, courseId: '' }))} options={[{ value: '', label: 'كل المدرسين' }, ...teachers]} />
                )}
                {manage
                  ? <CourseSelect hideLabel courses={courseOptions(data.slots, filters.teacherId)} value={filters.courseId} onChange={set('courseId')} allLabel="كل الكورسات" className="w-full sm:w-64" />
                  : <FilterSelect label="المادة" value={filters.subject} onChange={set('subject')} options={[{ value: '', label: 'كل المواد' }, ...data.subjects.map((s) => ({ value: s, label: s }))]} />}
                <FilterSelect label="اليوم" value={filters.day} onChange={set('day')} options={DAY_OPTIONS} />
                <div role="group" aria-label="طريقة العرض" className="flex rounded-full bg-ink-100 p-1">
                  {VIEWS.map(({ key, label, icon: Icon }) => (
                    <button key={key} type="button" aria-label={label} aria-pressed={view === key} onClick={() => setView(key)}
                      className={`grid h-11 w-11 place-items-center rounded-full transition ${view === key ? 'bg-white text-brand-700' : 'text-ink-500 hover:text-ink-900'}`}>
                      <Icon size={18} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </FilterBar>

              {/* One day reads best as a list; the week board is for the whole week. */}
              {view === 'week' && filters.day === ''
                ? <WeekBoard slots={slots} manage={manage} onEdit={edit} onDay={(day) => set('day')(String(day))} />
                : <SlotList slots={slots} manage={manage} onEdit={edit} />}
              <p className="text-xs text-ink-500">المواعيد بتوقيت القاهرة</p>

              <EventsSection manage={canGroup} />

              <Section title="التسليمات والاختبارات القادمة">
                {agenda.length
                  ? <AgendaList items={agenda.slice(0, 8)} columns />
                  : <EmptyState compact topic="exams" title="لا توجد تسليمات أو اختبارات قادمة" hint="استغل الوقت للمراجعة والتقدّم في دروسك." />}
              </Section>
            </div>
          )
        }}
      </Resource>
      {modal?.kind === 'slot' && (
        <SlotFormModal key={modal.slot?.id || 'new'} slot={modal.slot || null} onClose={() => setModal(null)} onSaved={() => { setModal(null); schedule.reload() }} />
      )}
      {modal?.kind === 'groups' && <GroupsModal courses={courses.data} onClose={() => { setModal(null); schedule.reload() }} />}
    </div>
  )
}
