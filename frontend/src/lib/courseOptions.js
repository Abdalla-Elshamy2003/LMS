const OTHER = 'مواد أخرى'

/** Courses ready for a picker: grouped by subject, and with the teacher's name wherever two courses share a title. */
export function groupCourses(courses) {
  const seen = new Map()
  for (const c of courses) seen.set(c.title, (seen.get(c.title) || 0) + 1)
  const groups = new Map()
  for (const c of courses) {
    const subject = c.subject || OTHER
    const label = seen.get(c.title) > 1 && c.teacherName ? `${c.title} — ${c.teacherName}` : c.title
    if (!groups.has(subject)) groups.set(subject, [])
    groups.get(subject).push({ value: String(c.id), label })
  }
  return [...groups].map(([subject, options]) => ({ subject, options: options.sort((a, b) => a.label.localeCompare(b.label, 'ar')) }))
    .sort((a, b) => (a.subject === OTHER) - (b.subject === OTHER) || a.subject.localeCompare(b.subject, 'ar'))
}
