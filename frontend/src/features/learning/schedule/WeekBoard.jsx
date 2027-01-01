import { EmptyState, Tag } from '../../../components/ui'
import { Paged } from '../../_shared'
import { fmtNum } from '../../../lib/format'
import { DAYS } from './schedule.config'
import SlotCard from './SlotCard'

/** An academy can hold dozens of classes a day: the week shows the first few of each, the day itself shows them all. */
const WIDE_LIMIT = 5
const PHONE_LIMIT = 3

const byDay = (slots, dayIndex) => slots.filter((s) => s.dayOfWeek === dayIndex)

function NoSlots({ manage }) {
  return (
    <div className="card">
      <EmptyState topic="attendance" title="مفيش مواعيد هنا"
        hint={manage ? 'غيّر الفلاتر، أو أضف أول موعد أسبوعي من الزر بالأعلى.' : 'هتظهر هنا مواعيد المواد المسجّل فيها بمجرد تنظيمها.'} />
    </div>
  )
}

function DaySlots({ slots, day, limit, compact, onEdit, onDay }) {
  const rest = slots.length - limit
  return (
    <>
      {slots.slice(0, limit).map((s) => <SlotCard key={s.id} slot={s} compact={compact} onEdit={onEdit} />)}
      {rest > 0 && <button type="button" onClick={() => onDay(day)} className="btn-soft w-full">و{fmtNum(rest)} كمان</button>}
    </>
  )
}

/** Seven day columns on wide screens (inside a scroll region), one stacked section per busy day on phones. */
export function WeekBoard({ slots, manage, onEdit, onDay }) {
  const todayIndex = new Date().getDay()
  const edit = manage ? onEdit : undefined
  if (!slots.length) return <NoSlots manage={manage} />
  return (
    <>
      <div role="region" aria-label="الجدول الأسبوعي" tabIndex={0} className="hidden overflow-x-auto rounded-3xl border border-ink-200 bg-white md:block">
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
                  <DaySlots slots={daySlots} day={dayIndex} limit={WIDE_LIMIT} compact onEdit={edit} onDay={onDay} />
                  {!daySlots.length && <p className="py-12 text-center text-xs text-ink-500">مفيش حصص</p>}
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
              <div className="space-y-3"><DaySlots slots={daySlots} day={dayIndex} limit={PHONE_LIMIT} onEdit={edit} onDay={onDay} /></div>
            </section>
          )
        })}
      </div>
    </>
  )
}

/** Every slot as a plain list, a page at a time, two columns from tablet up. */
export function SlotList({ slots, manage, onEdit }) {
  if (!slots.length) return <NoSlots manage={manage} />
  return (
    <Paged items={slots} size={12} noun="حصة" resetKey={slots[0]?.id}>
      {(rows) => (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((s) => (
            <div key={s.id}>
              <p className="mb-1.5 text-xs font-bold text-ink-600">{DAYS[s.dayOfWeek]}</p>
              <SlotCard slot={s} onEdit={manage ? onEdit : undefined} />
            </div>
          ))}
        </div>
      )}
    </Paged>
  )
}
