import { palette } from '../../../theme/tokens'

/** Day names by Date.getDay() index (0 = Sunday), the same numbering the API uses for `dayOfWeek`. */
export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export const MODE = { IN_PERSON: 'حضوري', ONLINE: 'أونلاين', HYBRID: 'هجين' }
export const MODE_OPTIONS = Object.entries(MODE)

/** Roles that may add, edit and delete weekly slots. The server stays the authority. */
export const SCHEDULE_MANAGERS = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER']

/** Subject colours a slot can be saved with: the four inks, in their deeper steps so white text stays readable. */
export const SLOT_COLORS = [
  { value: palette.mint[700], label: 'أخضر مزرق' },
  { value: palette.brand[600], label: 'أزرق' },
  { value: palette.grape[600], label: 'بنفسجي' },
  { value: palette.sun[700], label: 'ذهبي' },
  { value: palette.brand[900], label: 'كحلي' },
  { value: palette.grape[800], label: 'بنفسجي غامق' },
]

export const EMPTY_SLOT = {
  courseId: '', groupId: '', roomId: '', title: '', dayOfWeek: 0, startTime: '16:00', endTime: '17:30',
  deliveryMode: 'IN_PERSON', meetingUrl: '', color: SLOT_COLORS[0].value,
}

export const localTime = (value) => (value
  ? new Date(`2000-01-01T${value}`).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })
  : '')

export const dateTime = (value) => new Date(value).toLocaleString('ar-EG', {
  weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
})

/** What the server would refuse about a weekly slot, by field. */
export function slotErrors(form) {
  const errors = {}
  if (!form.courseId) errors.courseId = 'اختار الكورس'
  if (!form.startTime) errors.startTime = 'اكتب البداية'
  if (!form.endTime) errors.endTime = 'اكتب النهاية'
  else if (form.startTime && form.endTime <= form.startTime) errors.endTime = 'لازم تبقى بعد البداية'
  if (form.deliveryMode !== 'IN_PERSON' && form.meetingUrl && !/^https?:\/\/\S+$/i.test(form.meetingUrl.trim())) errors.meetingUrl = 'اكتب الرابط كامل، بيبدأ بـ https://'
  return errors
}

/** The slot that starts soonest from now, with its date in `at`. */
export function nextOccurrence(slots) {
  const now = new Date()
  let best = null
  for (const slot of slots) {
    const [h, m] = slot.startTime.split(':').map(Number)
    const d = new Date(now)
    const diff = (slot.dayOfWeek - now.getDay() + 7) % 7
    d.setDate(now.getDate() + diff)
    d.setHours(h, m, 0, 0)
    if (d <= now) d.setDate(d.getDate() + 7)
    if (!best || d < best.at) best = { ...slot, at: d }
  }
  return best
}

/** How many pairs of slots overlap while sharing a teacher, a room or a group. */
export function countConflicts(slots) {
  return slots.flatMap((a, i) => slots.slice(i + 1).filter((b) => {
    const overlaps = a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && a.endTime > b.startTime
    const sharesResource = (a.teacherId && a.teacherId === b.teacherId)
      || (a.roomId && a.roomId === b.roomId)
      || (a.groupId && a.groupId === b.groupId)
    return overlaps && sharesResource
  })).length
}

export const isUpcoming = (item) => new Date(item.at) > new Date()

export const AGENDA_KIND = {
  EXAM: { label: 'اختبار', to: '/app/exams' },
  HOMEWORK: { label: 'واجب', to: '/app/homework' },
}
export const agendaKind = (kind) => AGENDA_KIND[kind] || AGENDA_KIND.HOMEWORK
