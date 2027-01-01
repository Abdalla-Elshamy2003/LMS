import { cairoDate, cairoInstant, cairoTime } from '../../../lib/cairo.js'

/** Kinds of dates on the academy's calendar. `tone` is a Tag tone; the label carries the meaning. */
export const EVENT_TYPES = {
  EVENT: { label: 'مناسبة', tone: 'brand' }, MEETING: { label: 'اجتماع', tone: 'brand' }, HOLIDAY: { label: 'إجازة', tone: 'success' },
  EXAM: { label: 'امتحان', tone: 'warning' }, DEADLINE: { label: 'آخر ميعاد', tone: 'danger' }, LECTURE: { label: 'محاضرة', tone: 'neutral' },
}

export const eventForm = (event, now = new Date()) => (event ? {
  title: event.title, type: event.type, date: cairoDate(event.startAt), startTime: cairoTime(event.startAt), endTime: event.endAt ? cairoTime(event.endAt) : '',
} : { title: '', type: 'EVENT', date: cairoDate(now), startTime: '10:00', endTime: '' })

/** An event already running over several days keeps its last day; the form only changes the hour. */
const endDate = (form, event) => {
  const last = event?.endAt && cairoDate(event.endAt)
  return last && last > form.date ? last : form.date
}

export function eventErrors(form, event) {
  const errors = {}
  if (!form.title.trim()) errors.title = 'اكتب عنوان المناسبة'
  else if (form.title.trim().length > 150) errors.title = 'العنوان طويل، خليه ١٥٠ حرف بالكتير'
  if (!form.date) errors.date = 'اختار اليوم'
  if (!form.startTime) errors.startTime = 'اكتب البداية'
  if (form.date && form.startTime && form.endTime && `${endDate(form, event)}${form.endTime}` <= `${form.date}${form.startTime}`) errors.endTime = 'لازم تبقى بعد البداية'
  return errors
}

export const eventBody = (form, event) => ({
  title: form.title.trim(), type: form.type, startAt: cairoInstant(form.date, form.startTime),
  endAt: form.endTime ? cairoInstant(endDate(form, event), form.endTime) : null, branchId: event?.branchId ?? null,
})
