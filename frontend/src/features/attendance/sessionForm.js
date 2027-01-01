import { cairoDate, cairoTime } from '../../lib/cairo.js'

const toMinutes = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m }
const toTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const LAST_MINUTE = 23 * 60 + 59

/** A time moved by minutes, kept inside the same day. */
export const shiftTime = (time, minutes) => toTime(Math.min(LAST_MINUTE, Math.max(0, toMinutes(time) + minutes)))

/** The form for a new session (today, at the half hour nearest to now, for an hour and a half) or for editing `session`. */
export function sessionForm(session, now = new Date()) {
  if (!session) {
    const start = toTime(Math.min(22 * 60, Math.round(toMinutes(cairoTime(now)) / 30) * 30))
    return { courseId: '', groupId: '', roomId: '', title: '', date: cairoDate(now), startTime: start, endTime: shiftTime(start, 90) }
  }
  const at = session.scheduledStart || now
  return {
    courseId: String(session.courseId), groupId: session.groupId ? String(session.groupId) : '', roomId: session.roomId ? String(session.roomId) : '',
    title: session.title, date: cairoDate(at), startTime: cairoTime(at),
    endTime: session.scheduledEnd ? cairoTime(session.scheduledEnd) : shiftTime(cairoTime(at), 90),
  }
}

/** What the server would refuse, by field. */
export function sessionErrors(form) {
  const errors = {}
  if (!form.courseId) errors.courseId = 'اختار الكورس'
  if (!form.date) errors.date = 'اختار يوم الحصة'
  if (!form.startTime) errors.startTime = 'اكتب البداية'
  if (!form.endTime) errors.endTime = 'اكتب النهاية'
  else if (form.startTime && form.endTime <= form.startTime) errors.endTime = 'لازم تبقى بعد البداية'
  if (form.title.trim().length > 150) errors.title = 'العنوان طويل، خليه ١٥٠ حرف بالكتير'
  return errors
}

export const sessionBody = (form) => ({
  courseId: Number(form.courseId), groupId: form.groupId ? Number(form.groupId) : null, roomId: form.roomId ? Number(form.roomId) : null,
  title: form.title.trim() || null, date: form.date, startTime: form.startTime, endTime: form.endTime,
})

const same = (a, b) => a.status === b.status && (a.lateMinutes || 0) === (b.lateMinutes || 0) && (a.reason || '') === (b.reason || '')

/** Only the roster rows that differ from what was loaded, ready to send. */
export function rosterChanges(saved, rows) {
  const before = new Map(saved.map((r) => [r.studentId, r]))
  return rows.filter((r) => !same(before.get(r.studentId) || { status: 'UNMARKED' }, r)).map((r) => ({
    studentId: r.studentId, status: r.status, lateMinutes: r.status === 'LATE' ? r.lateMinutes || 0 : 0, reason: r.reason || null,
  }))
}

/** What a check-in ended with, in words. */
export function checkInText({ status, lateMinutes }) {
  if (status === 'EXCUSED') return 'متسجل لك عذر في الحصة دي'
  if (status === 'LATE') return lateMinutes ? `متسجل متأخر ${lateMinutes.toLocaleString('ar-EG')} دقيقة` : 'متسجل متأخر'
  return 'متسجل حاضر في الحصة دي'
}
