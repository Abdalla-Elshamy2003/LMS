import { CalendarDays } from 'lucide-react'
import { EmptyState, Tag } from '../../../components/ui'
import { DAYS } from './schedule.config'
import SlotCard from './SlotCard'

const byDay = (slots, dayIndex) => slots.filter((s) => s.dayOfWeek === dayIndex)

function NoSlots({ manage }) {
  return (
    <div className="card">
      <EmptyState icon={CalendarDays} title="لا توجد مواعيد لهذه المادة"
        hint={manage ? 'أضف أول موعد أسبوعي من الزر بالأعلى.' : 'هتظهر هنا مواعيد المواد المسجّل فيها بمجرد تنظيمها.'} />
    </div>
  )
}

/** Seven day columns on wide screens (inside a scroll region), one stacked section per busy day on phones. */
export function WeekBoard({ slots, manage, onEdit }) {
  const todayIndex = new Date().getDay()
  const edit = manage ? onEdit : undefined
  return (
    <>
      <div role="region" aria-label="الجدول الأسبوعي" tabIndex={0} className="hidden overflow-x-auto rounded-3xl border border-ink-200 bg-white shadow-soft md:block">
        <div className="grid min-w-[980px] grid-cols-7">
          {DAYS.map((day, dayIndex) => {
            const today = dayIndex === todayIndex
            const daySlots = byDay(slots, dayIndex)
            return (
              <section key={day} aria-label={day} className={`min-h-[350px] border-ink-200 ${dayIndex > 0 ? 'border-s' : ''} ${today ? 'bg-brand-50/60' : ''}`}>
                <div className={`border-b p-3 text-center ${today ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-900'}`}>
                  <h3 className="font-display text-base font-bold">{day}</h3>
                  {today && <span className="text-xs text-brand-100">اليوم</span>}
                </div>
                <div className="space-y-3 p-3">
                  {daySlots.map((s) => <SlotCard key={s.id} slot={s} compact onEdit={edit} />)}
                  {!daySlots.length && <p className="py-12 text-center text-xs text-ink-400">وقت للمراجعة</p>}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <div className="space-y-3 md:hidden">
        {DAYS.map((day, dayIndex) => {
          const daySlots = byDay(slots, dayIndex)
          if (!daySlots.length) return null
          const today = dayIndex === todayIndex
          return (
            <section key={day} className={`rounded-2xl border p-4 ${today ? 'border-brand-300 bg-brand-50/60' : 'border-ink-200 bg-white'}`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="section-title">{day}</h3>
                {today && <Tag tone="brand">اليوم</Tag>}
              </div>
              <div className="space-y-3">{daySlots.map((s) => <SlotCard key={s.id} slot={s} onEdit={edit} />)}</div>
            </section>
          )
        })}
        {!slots.length && <NoSlots manage={manage} />}
      </div>
    </>
  )
}

/** Every slot as a plain list, two columns from tablet up. */
export function SlotList({ slots, manage, onEdit }) {
  if (!slots.length) return <NoSlots manage={manage} />
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {slots.map((s) => <SlotCard key={s.id} slot={s} onEdit={manage ? onEdit : undefined} />)}
    </div>
  )
}
