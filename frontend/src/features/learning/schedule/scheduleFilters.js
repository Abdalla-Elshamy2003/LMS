export const NO_FILTERS = { subject: '', teacherId: '', courseId: '', day: '' }

/** The slots a reader asked for. Each filter left empty lets everything through. */
export const filterSlots = (slots, { subject, teacherId, courseId, day }) => slots.filter((s) => (!subject || s.subject === subject)
  && (!teacherId || String(s.teacherId) === teacherId) && (!courseId || String(s.courseId) === courseId)
  && (day === '' || s.dayOfWeek === Number(day)))

const unique = (slots, key, pick) => [...new Map(slots.filter((s) => s[key]).map((s) => [s[key], pick(s)])).values()]

/** The teachers in the schedule, by name. */
export const teacherOptions = (slots) => unique(slots, 'teacherId', (s) => ({ value: String(s.teacherId), label: s.teacherName || 'مدرس' }))
  .sort((a, b) => a.label.localeCompare(b.label, 'ar'))

/** The courses in the schedule, for the teacher already picked. Shaped for CourseSelect. */
export const courseOptions = (slots, teacherId) => unique(filterSlots(slots, { ...NO_FILTERS, teacherId }), 'courseId',
  (s) => ({ id: s.courseId, title: s.courseTitle, subject: s.subject, teacherName: s.teacherName }))
